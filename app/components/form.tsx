"use client";

import { Fragment, useLayoutEffect, useState } from "react";

export const primaryButton = "flex min-h-13 items-center justify-center rounded-xl bg-brand px-4 py-3 text-center text-t5 font-bold text-white disabled:bg-gray-200 disabled:text-disabled";
export const secondaryButton = "flex min-h-13 items-center justify-center rounded-xl bg-gray-100 px-4 py-3 text-center text-t5 font-bold disabled:text-disabled";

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
            className={`min-h-10 rounded-full border px-4 py-2 text-t4 font-medium ${on ? "border-brand bg-brand text-white" : "border-gray-300"}`}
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
