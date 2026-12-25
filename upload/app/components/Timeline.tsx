"use client";

import { useRef } from "react";
import { recordDay } from "@/lib/day";
import { LEVELS, elapsedText, mealKind, previousMeal, timeText, type Meal, type Memo, type Symptom } from "@/lib/records";
import { CheckIcon, MealIcon, MemoIcon, SymptomIcon } from "./icons";

export type Item =
  | { kind: "meal"; id: string; at: string; meal: Meal }
  | { kind: "symptom"; id: string; at: string; symptom: Symptom }
  | { kind: "memo"; id: string; at: string; memo: Memo };

const STYLE = {
  meal: { Icon: MealIcon, className: "bg-meal text-white" },
  symptom: { Icon: SymptomIcon, className: "bg-symptom text-white" },
  memo: { Icon: MemoIcon, className: "bg-memo text-white" },
};

/** 두 기록 사이의 시간. 화면에 보이는 분 단위로 계산합니다. */
function intervalText(from: string, to: string) {
  const minute = (iso: string) => new Date(Math.floor(new Date(iso).getTime() / 60000) * 60000).toISOString();
  const text = elapsedText(minute(from), minute(to));
  return text === "0분" ? "같은 시각" : `${text} 경과`;
}

/** 카드의 제목과 설명. meals에는 증상과 이을 수 있게 전날 식사도 들어 있습니다. */
function content(item: Item, meals: Meal[], day: number) {
  if (item.kind === "meal") {
    const { meal } = item;
    return {
      title: mealKind(meal.eaten_at),
      body: (
        <>
          <span className="block">
            {meal.tags.join(", ")} · {meal.amount}
          </span>
          {meal.name && <span className="block">{meal.name}</span>}
        </>
      ),
    };
  }
  if (item.kind === "memo") {
    return { title: "메모", body: <span className="line-clamp-3 whitespace-pre-wrap">{item.memo.content}</span> };
  }
  const before = previousMeal(meals, item.at);
  const otherDay = before && recordDay(new Date(before.eaten_at)).getTime() !== day;
  return {
    title: item.symptom.types.length ? item.symptom.types.join(", ") : "증상",
    body: before ? (
      <span className="block">
        {otherDay && "전날 "}
        {mealKind(before.eaten_at)} 후 {elapsedText(before.eaten_at, item.at)}
      </span>
    ) : (
      <span className="block">연결된 식사 기록 없음</span>
    ),
  };
}

function Card({
  item,
  meals,
  day,
  editing,
  checked,
  onPress,
  onSwipe,
}: {
  item: Item;
  meals: Meal[];
  day: number;
  editing: boolean;
  checked: boolean;
  onPress: () => void;
  onSwipe: () => void;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  // 밀기 직후에 따라오는 '누름'은 무시합니다.
  const swiped = useRef(false);
  const { Icon, className } = STYLE[item.kind];
  const { title, body } = content(item, meals, day);
  // 속 상태를 고른 증상은 아이콘 대신 그 얼굴을 보여줍니다.
  const level = item.kind === "symptom" && item.symptom.level ? LEVELS[item.symptom.level - 1] : null;

  return (
    <button
      type="button"
      aria-pressed={editing ? checked : undefined}
      onClick={() => {
        if (swiped.current) swiped.current = false;
        else onPress();
      }}
      onPointerDown={(e) => {
        swiped.current = false;
        start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!start.current || editing) return;
        const dx = e.clientX - start.current.x;
        const dy = e.clientY - start.current.y;
        // 왼쪽으로 충분히, 위아래보다 훨씬 많이 움직였을 때만
        if (dx < -50 && Math.abs(dx) > Math.abs(dy) * 2) {
          start.current = null;
          swiped.current = true;
          onSwipe();
        }
      }}
      onPointerCancel={() => (start.current = null)}
      onPointerUp={() => (start.current = null)}
      // 위아래 스크롤은 브라우저에 맡기고 좌우 밀기만 받습니다.
      className="flex w-full touch-pan-y select-none items-center gap-3 rounded-2xl bg-gray-50 px-4 py-4 text-left"
    >
      {/* 평소에는 종류 아이콘, 편집 중에는 선택 표시 */}
      {editing ? (
        <span
          aria-hidden
          className={`flex size-8 shrink-0 items-center justify-center rounded-full ${checked ? "bg-brand text-white" : "border-2 border-gray-300 bg-white"}`}
        >
          {checked && <CheckIcon className="size-4" />}
        </span>
      ) : level ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={level.face} alt={`속 상태 ${level.label}`} className="size-8 shrink-0 rounded-full" />
      ) : (
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${className}`}>
          <Icon className="size-4" />
        </span>
      )}
      <span className="min-w-0 flex-1 break-words">
        <span className="block text-t5 font-medium">{title}</span>
        <span className="block text-t3 text-gray-500">{body}</span>
      </span>
      <span className="shrink-0 self-start text-t2 text-gray-500 tabular-nums">{timeText(item.at)}</span>
    </button>
  );
}

/** 시간순 기록 목록. 카드 사이에 지난 시간을 보여줍니다. */
export default function Timeline({
  items,
  meals,
  day,
  editing,
  selected,
  onPress,
  onSwipe,
}: {
  items: Item[];
  meals: Meal[];
  day: number;
  editing: boolean;
  selected: Set<string>;
  onPress: (item: Item) => void;
  onSwipe: (item: Item) => void;
}) {
  return (
    <ol className="flex flex-col">
      {items.map((item, i) => (
        <li key={item.id}>
          {i > 0 && (
            <p className="ml-8 border-l border-gray-200 py-2 pl-4 text-t2 text-gray-500">
              {intervalText(items[i - 1].at, item.at)}
            </p>
          )}
          <Card
            item={item}
            meals={meals}
            day={day}
            editing={editing}
            checked={selected.has(item.id)}
            onPress={() => onPress(item)}
            onSwipe={() => onSwipe(item)}
          />
        </li>
      ))}
    </ol>
  );
}
