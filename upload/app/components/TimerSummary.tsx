"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clock, fetchData, isRunning, minutesLeft, type Data } from "@/lib/timer";
import { ForwardIcon, TimerIcon } from "./icons";

/** 홈의 타이머 카드. 누르면 타이머 화면으로 갑니다. */
export default function TimerSummary() {
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchData().then(
      (next) => {
        if (!active) return;
        setData(next);
        setNow(next.fetchedAt);
        setFailed(false);
      },
      () => active && setFailed(true),
    );
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const timer = data?.timer ?? null;
  const running = timer && isRunning(timer, now) ? timer : null;

  return (
    <Link href="/timer" className="flex items-center gap-3 rounded-2xl bg-brand px-4 py-4 text-white">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-deep">
        <TimerIcon className="size-4" />
      </span>
      <span className="flex-1 text-t5 font-medium">식후 타이머</span>
      <span className="text-t5 font-bold tabular-nums text-accent">
        {failed
          ? "불러오지 못했어요"
          : !data
            ? "불러오는 중"
            : running
              ? clock(minutesLeft(running, now))
              : timer
                ? "완료"
                : null}
      </span>
      <ForwardIcon className="size-4 text-gray-400" />
    </Link>
  );
}
