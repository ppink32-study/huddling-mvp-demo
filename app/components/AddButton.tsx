"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { defaultTimeOn } from "@/lib/records";
import Dialog from "./Dialog";
import { CloseIcon, MealIcon, MemoIcon, PlusIcon, SymptomIcon } from "./icons";

const MENU = [
  { href: "/meal", label: "식사 기록", Icon: MealIcon, className: "bg-meal" },
  { href: "/symptom", label: "증상 기록", Icon: SymptomIcon, className: "bg-symptom" },
  { href: "/memo", label: "메모 기록", Icon: MemoIcon, className: "bg-memo" },
];

// 하단 메뉴 위에 같은 자리로 둡니다.
const place = "fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-[max(1.5rem,calc(50%-10.5rem))]";
const round = "flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-lg";

/** 오른쪽 아래 + 버튼. day는 기록을 넣을 날짜입니다. */
export default function AddButton({ day }: { day: Date }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function go(href: string) {
    setOpen(false);
    router.push(`${href}?time=${defaultTimeOn(day)}`);
  }

  if (!open) {
    return (
      <button aria-label="기록 추가" aria-expanded={false} className={`${place} ${round} z-10`} onClick={() => setOpen(true)}>
        <PlusIcon className="size-7" />
      </button>
    );
  }

  return (
    <Dialog
      label="기록 추가"
      onClose={() => setOpen(false)}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent"
    >
      <div className={`${place} flex flex-col items-end gap-3`}>
        {MENU.map(({ href, label, Icon, className }) => (
          <button key={href} className="flex items-center gap-3" onClick={() => go(href)}>
            <span className="rounded-lg bg-white px-3 py-2 font-semibold shadow">{label}</span>
            <span className={`mr-1.5 flex size-11 items-center justify-center rounded-full text-white ${className}`}>
              <Icon />
            </span>
          </button>
        ))}
        <button aria-label="닫기" className={round} onClick={() => setOpen(false)}>
          <CloseIcon className="size-7" />
        </button>
      </div>
    </Dialog>
  );
}
