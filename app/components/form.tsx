"use client";

import { Fragment, useLayoutEffect, useState } from "react";

export const primaryButton = "rounded-xl bg-[#5f755f] px-4 py-3 text-center font-semibold text-white disabled:opacity-40";
export const secondaryButton = "rounded-xl border border-gray-300 px-4 py-3 text-center disabled:opacity-40";

/** 눌러서 고르는 선택지 */
export function Chips({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (option: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(option)}
            className={`rounded-full border px-4 py-2 ${on ? "border-[#5f755f] bg-[#5f755f] text-white" : "border-gray-300"}`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

/** 다른 화면에 갔다가 돌아오면 입력칸을 처음 상태로 만듭니다. */
export function FreshOnReturn({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((v) => v + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
