"use client";

import { useEffect, useState } from "react";
import { recordDay, weekOf } from "@/lib/day";
import { DAY_MS, elapsedText, previousMeal, timeText, type Meal, type Symptom } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { secondaryButton } from "./form";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const addDays = (day: Date, n: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);

type Day = { meals: Meal[]; symptoms: Symptom[] };

/** 기록일 하루: 그날 새벽 4시부터 다음 날 새벽 4시까지 */
async function fetchDay(day: Date): Promise<Day> {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 4);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 4);
  const [meals, symptoms] = await Promise.all([
    // 증상과 연결하려고 전날 식사까지 읽습니다.
    supabase
      .from("meals")
      .select("id, eaten_at, tags, amount, name")
      .gte("eaten_at", new Date(start.getTime() - DAY_MS).toISOString())
      .lt("eaten_at", end.toISOString()),
    supabase
      .from("symptoms")
      .select("id, occurred_at, types")
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString()),
  ]);
  if (meals.error) throw meals.error;
  if (symptoms.error) throw symptoms.error;
  return { meals: meals.data, symptoms: symptoms.data };
}

function Timeline({ day }: { day: Date }) {
  const key = day.getTime();
  const [result, setResult] = useState<{ key: number; data?: Day; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchDay(new Date(key)).then(
      (data) => active && setResult({ key, data }),
      (e) => active && setResult({ key, error: e.message }),
    );
    return () => {
      active = false;
    };
  }, [key, attempt]);

  // 다른 날짜의 결과는 보여주지 않습니다.
  const current = result?.key === key ? result : null;
  if (!current) return <p>불러오는 중</p>;
  if (!current.data) {
    return (
      <>
        <p role="alert" className="text-red-700">
          기록을 불러오지 못했어요. ({current.error})
        </p>
        <button className={secondaryButton} onClick={() => setAttempt((n) => n + 1)}>
          다시 시도
        </button>
      </>
    );
  }

  const { meals, symptoms } = current.data;
  const items = [
    ...meals
      .filter((meal) => recordDay(new Date(meal.eaten_at)).getTime() === key)
      .map((meal) => ({ at: meal.eaten_at, meal, symptom: null })),
    ...symptoms.map((symptom) => ({ at: symptom.occurred_at, meal: null, symptom })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  if (items.length === 0) return <p className="text-gray-600">기록이 없어요</p>;

  return (
    <ol className="flex flex-col gap-2">
      {items.map(({ at, meal, symptom }) => {
        if (meal) {
          return (
            <li key={meal.id} className="rounded-xl border border-gray-200 p-3">
              <p className="font-semibold">{timeText(at)} · 식사</p>
              <p>
                {meal.tags.join(", ")} · {meal.amount}
              </p>
              {meal.name && <p className="text-sm text-gray-600">{meal.name}</p>}
            </li>
          );
        }
        const before = previousMeal(meals, at);
        const otherDay = before && recordDay(new Date(before.eaten_at)).getTime() !== key;
        return (
          <li key={symptom!.id} className="rounded-xl border border-orange-300 p-3">
            <p className="font-semibold">{timeText(at)} · 증상</p>
            <p>{symptom!.types.length ? symptom!.types.join(", ") : "종류를 고르지 않음"}</p>
            {before && (
              <p className="text-sm text-gray-600">
                식사 후 {elapsedText(before.eaten_at, at)}
                {otherDay && ` (전날 ${timeText(before.eaten_at)} 식사)`}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** 주간 캘린더와 선택한 날의 타임라인 */
export default function Records() {
  const [today] = useState(() => recordDay(new Date()));
  const [selected, setSelected] = useState(today);
  const week = weekOf(selected);
  const isThisWeek = week.some((day) => day.getTime() === today.getTime());

  function moveWeek(n: number) {
    const moved = addDays(selected, n * 7);
    setSelected(moved > today ? today : moved);
  }

  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <button className="px-2 py-1" onClick={() => moveWeek(-1)}>
            ‹ 이전 주
          </button>
          <h2 className="font-semibold">
            {isThisWeek ? "이번 주" : `${week[0].getMonth() + 1}월 ${week[0].getDate()}일 주`}
          </h2>
          <button className="px-2 py-1 disabled:opacity-30" disabled={isThisWeek} onClick={() => moveWeek(1)}>
            다음 주 ›
          </button>
        </div>
        <ol className="grid grid-cols-7 gap-1 text-center">
          {week.map((day) => {
            const isSelected = day.getTime() === selected.getTime();
            const isToday = day.getTime() === today.getTime();
            return (
              <li key={day.getTime()}>
                <button
                  aria-pressed={isSelected}
                  aria-current={isToday ? "date" : undefined}
                  disabled={day > today}
                  onClick={() => setSelected(day)}
                  className={`w-full rounded-lg border py-2 disabled:opacity-30 ${isSelected ? "border-black bg-black text-white" : isToday ? "border-black" : "border-gray-300"}`}
                >
                  <span className="block text-xs">{WEEKDAYS[day.getDay()]}</span>
                  <span className="block">{day.getDate()}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">
          {selected.getTime() === today.getTime() ? "오늘" : `${selected.getMonth() + 1}월 ${selected.getDate()}일`} 기록
        </h2>
        <Timeline day={selected} />
      </section>
    </>
  );
}
