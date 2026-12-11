"use client";

import { useEffect, useState } from "react";
import { COLORS, dayColor } from "@/lib/colors";
import { weekOf } from "@/lib/day";
import { supabase } from "@/lib/supabase";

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
  const arrow = "size-11 text-2xl disabled:opacity-30";

  return (
    <section aria-label="달력" className="flex flex-col gap-2 border-b border-gray-200 pb-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">
          <button className="min-h-11" aria-expanded={monthly} onClick={() => setMonthly((m) => !m)}>
            {selected.getFullYear()}년 {selected.getMonth() + 1}월{" "}
            <span aria-hidden className="text-xs">
              {monthly ? "▲" : "▼"}
            </span>
            <span className="sr-only">{monthly ? "주간 보기" : "월간 보기"}</span>
          </button>
        </h2>
        <div className="flex">
          <button className={arrow} aria-label={`이전 ${unit}`} onClick={() => move(-1)}>
            ‹
          </button>
          <button className={arrow} aria-label={`다음 ${unit}`} disabled={isCurrent} onClick={() => move(1)}>
            ›
          </button>
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-sm text-gray-600">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-y-1 text-center">
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`blank-${i}`} aria-hidden />
        ))}
        {days.map((day) => {
          const isSelected = day.getTime() === selected.getTime();
          const isToday = day.getTime() === today.getTime();
          const future = day > today;
          // 불러오기 전에는 점을 찍지 않습니다. (회색은 '기록 없음'이라는 뜻이라서)
          const color = !future && loaded?.data ? COLORS[dayColor(day, loaded.data.meals, loaded.data.symptoms)] : null;
          return (
            <li key={day.getTime()}>
              <button
                aria-pressed={isSelected}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${day.getMonth() + 1}월 ${day.getDate()}일${color ? `, ${color.meaning}` : ""}`}
                disabled={future}
                onClick={() => onSelect(day)}
                className="flex w-full flex-col items-center gap-1 py-1 disabled:opacity-30"
              >
                <span
                  className={`flex size-9 items-center justify-center rounded-full ${isSelected ? "bg-brand font-bold text-white" : ""} ${isToday && !isSelected ? "underline underline-offset-4" : ""}`}
                >
                  {day.getDate()}
                </span>
                <span aria-hidden className={`size-2 rounded-full ${color?.className ?? ""}`} />
              </button>
            </li>
          );
        })}
      </ol>
      <ul aria-label="색 설명" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
        {Object.values(COLORS).map((color) => (
          <li key={color.name} className="flex items-center gap-1">
            <span aria-hidden className={`size-2 rounded-full ${color.className}`} />
            {color.name}: {color.meaning}
          </li>
        ))}
      </ul>
      {loaded && !loaded.data && (
        <p role="alert" className="text-sm text-red-700">
          날짜 색을 불러오지 못했어요.
        </p>
      )}
    </section>
  );
}
