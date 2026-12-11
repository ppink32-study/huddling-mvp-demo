"use client";

import Link from "next/link";
import { useState } from "react";
import { recordDay, weekOf } from "@/lib/day";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const recordButton = "rounded-lg border border-black px-4 py-3 text-center font-semibold";

export default function Home() {
  const [today] = useState(() => recordDay(new Date()));

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-bold">Mealu</h1>

      <section className="rounded-lg border border-gray-400 p-4">
        <h2 className="font-semibold">타이머</h2>
        <p>준비 중</p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/meal" className={recordButton}>
          식사 기록
        </Link>
        <Link href="/symptom" className={recordButton}>
          증상 기록
        </Link>
      </div>

      <section>
        <h2 className="mb-2 font-semibold">이번 주</h2>
        <ol className="grid grid-cols-7 gap-1 text-center">
          {weekOf(today).map((day) => {
            const isToday = day.getTime() === today.getTime();
            return (
              <li
                key={day.getTime()}
                aria-current={isToday ? "date" : undefined}
                className={`rounded-lg border py-2 ${isToday ? "border-black bg-black text-white" : "border-gray-300"}`}
              >
                <div className="text-xs">{WEEKDAYS[day.getDay()]}</div>
                <div>{day.getDate()}</div>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
