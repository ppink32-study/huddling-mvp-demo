"use client";

import { useEffect, useState } from "react";
import { COLORS, dayColor } from "@/lib/colors";
import { weekOf } from "@/lib/day";
import { supabase } from "@/lib/supabase";
import { BackIcon, ForwardIcon } from "./icons";

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

const addDays = (day: Date, n: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);

/** 그 달의 모든 날짜 */
function monthOf(day: Date): Date[] {
  const count = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => new Date(day.getFullYear(), day.getMonth(), i + 1));
}

/** 첫날부터 count일 동안의 식사·증상. 날짜 색을 계산할 때 씁니다. (메모는 색에 넣지 않습니다) */
async function fetchRange(first: Date, count: number) {
  const start = new Date(first.getFullYear(), first.getMonth(), first.getDate(), 4).toISOString();
  const end = new Date(first.getFullYear(), first.getMonth(), first.getDate() + count, 4).toISOString();
  const [meals, symptoms] = await Promise.all([
    supabase.from("meals").select("eaten_at, tags").gte("eaten_at", start).lt("eaten_at", end),
    supabase.from("symptoms").select("occurred_at").gte("occurred_at", start).lt("occurred_at", end),
  ]);
  if (meals.error) throw meals.error;
  if (symptoms.error) throw symptoms.error;
  return { meals: meals.data, symptoms: symptoms.data };
}

type Range = Awaited<ReturnType<typeof fetchRange>>;

/** 주간 달력. 년·월을 누르면 한 달로 펼칩니다. version이 바뀌면 다시 읽습니다. */
export default function Calendar({
  today,
  selected,
  onSelect,
  version,
}: {
  today: Date;
  selected: Date;
  onSelect: (day: Date) => void;
  version: number;
}) {
  const [monthly, setMonthly] = useState(false);
  const days = monthly ? monthOf(selected) : weekOf(selected);
  const isCurrent = days.some((day) => day.getTime() === today.getTime());
  const firstTime = days[0].getTime();
  const rangeKey = `${firstTime}-${days.length}`;
  const [range, setRange] = useState<{ key: string; data?: Range } | null>(null);

  useEffect(() => {
    let active = true;
    const key = `${firstTime}-${days.length}`;
    fetchRange(new Date(firstTime), days.length).then(
      (data) => active && setRange({ key, data }),
      () => active && setRange({ key }),
    );
    return () => {
      active = false;
    };
  }, [firstTime, days.length, version]);

  const loaded = range?.key === rangeKey ? range : null;

  /** 이전·다음 주(또는 달)로 이동. 미래로는 넘어가지 않습니다. */
  function move(n: number) {
    let moved = addDays(selected, n * 7);
    if (monthly) {
      const target = monthOf(new Date(selected.getFullYear(), selected.getMonth() + n, 1));
      moved = target[Math.min(selected.getDate(), target.length) - 1];
    }
    onSelect(moved > today ? today : moved);
  }

  const unit = monthly ? "달" : "주";
  // 월간에서 1일이 월요일이 아니면 앞을 비웁니다.
  const blanks = monthly ? (days[0].getDay() + 6) % 7 : 0;
  const arrow = "flex size-9 items-center justify-center disabled:opacity-30";

  return (
    <section aria-label="달력" className="flex flex-col gap-4 border-b border-gray-100 pb-4">
      <div className="flex items-center gap-3">
        <div role="group" aria-label="보기 방식" className="flex rounded-full bg-gray-100 p-1">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              aria-pressed={monthly === value}
              aria-label={value ? "월간 보기" : "주간 보기"}
              onClick={() => setMonthly(value)}
              className={`h-8 w-11 rounded-full text-t4 font-bold ${monthly === value ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}
            >
              {value ? "월" : "주"}
            </button>
          ))}
        </div>
        <h2 className="text-t6 font-bold tabular-nums">
          {selected.getFullYear()}. {selected.getMonth() + 1}
        </h2>
        <div className="ml-auto flex">
          <button className={arrow} aria-label={`이전 ${unit}`} onClick={() => move(-1)}>
            <BackIcon />
          </button>
          <button className={arrow} aria-label={`다음 ${unit}`} disabled={isCurrent} onClick={() => move(1)}>
            <ForwardIcon />
          </button>
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-t4 text-gray-600">
        {WEEKDAYS.map((d) => (
          <span key={d} className={d === "토" ? "text-saturday" : d === "일" ? "text-red-500" : ""}>
            {d}
          </span>
        ))}
      </div>
      <ol className="-mt-2 grid grid-cols-7 gap-y-2 text-center">
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`blank-${i}`} aria-hidden />
        ))}
        {days.map((day) => {
          const isSelected = day.getTime() === selected.getTime();
          const isToday = day.getTime() === today.getTime();
          const future = day > today;
          const key = !future && loaded?.data ? dayColor(day, loaded.data.meals, loaded.data.symptoms) : null;
          // 기록이 없는 날은 캐릭터 없이 빈 동그라미입니다.
          const character = key && key !== "gray" ? `/characters/${key}.svg` : null;
          return (
            <li key={day.getTime()}>
              <button
                aria-pressed={isSelected}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${day.getMonth() + 1}월 ${day.getDate()}일${key ? `, ${COLORS[key].meaning}` : ""}`}
                disabled={future}
                onClick={() => onSelect(day)}
                className="flex w-full flex-col items-center gap-2"
              >
                <span
                  className={`flex aspect-square w-full max-w-11 items-center justify-center overflow-hidden rounded-full border-[3px] ${isSelected ? "border-brand" : "border-transparent"}`}
                >
                  {character ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={character} alt="" className="size-full" />
                  ) : (
                    <span className={`size-full rounded-full ${future ? "bg-gray-50" : "bg-gray-100"}`} />
                  )}
                </span>
                <span
                  className={`text-t4 tabular-nums ${isSelected ? "font-bold" : future ? "text-disabled" : "text-gray-600"}`}
                >
                  {day.getDate()}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {loaded && !loaded.data && (
        <p role="alert" className="text-t4 text-red-700">
          날짜 상태를 불러오지 못했어요.
        </p>
      )}
    </section>
  );
}
