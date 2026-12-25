"use client";

import { useState } from "react";
import { AMOUNTS, FOOD_TAGS, SYMPTOM_TYPES, checkTime, toInputValue, noLevelColumn } from "@/lib/records";
import LevelPicker from "./LevelPicker";
import { supabase } from "@/lib/supabase";
import Dialog from "./Dialog";
import { Chips, primaryButton, secondaryButton } from "./form";
import type { Item } from "./Timeline";

const input = "min-h-12 rounded-xl bg-gray-100 px-4 py-2 text-t5 font-normal";

export const TABLE = { meal: "meals", symptom: "symptoms", memo: "memos" } as const;
const NAME = { meal: "식사", symptom: "증상", memo: "메모" };
const TIME_LABEL = { meal: "다 먹은 시각", symptom: "느낀 시각", memo: "기록 시각" };

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/** 카드를 눌렀을 때 열리는 상세·수정 창 */
export default function RecordSheet({ item, onClose, onChanged }: { item: Item; onClose: () => void; onChanged: () => void }) {
  const meal = item.kind === "meal" ? item.meal : null;
  const [picked, setPicked] = useState(
    item.kind === "meal" ? item.meal.tags : item.kind === "symptom" ? item.symptom.types : [],
  );
  const [amount, setAmount] = useState(meal?.amount ?? "");
  const savedLevel = item.kind === "symptom" ? (item.symptom.level ?? null) : null;
  const [level, setLevel] = useState(savedLevel);
  const [name, setName] = useState(meal?.name ?? "");
  const [text, setText] = useState(item.kind === "memo" ? item.memo.content : "");
  const [time, setTime] = useState(() => toInputValue(new Date(item.at)));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const checked = checkTime(time);
    if ("problem" in checked) return setError(checked.problem);

    setBusy(true);
    setError("");
    const { error } =
      item.kind === "meal"
        ? await supabase
            .from("meals")
            .update({ eaten_at: checked.iso, tags: picked, amount, name: name.trim() || null })
            .eq("id", item.id)
        : item.kind === "symptom"
          ? await supabase
              .from("symptoms")
              // 단계는 바꿨을 때만 보냅니다.
              .update({ occurred_at: checked.iso, types: picked, ...(level !== savedLevel && { level }) })
              .eq("id", item.id)
          : await supabase.from("memos").update({ noted_at: checked.iso, content: text.trim() }).eq("id", item.id);
    setBusy(false);
    if (error) return setError(noLevelColumn(error) ? "속 상태 단계는 아직 저장할 수 없어요." : `저장하지 못했어요. (${error.message})`);
    onChanged();
  }

  async function remove() {
    setBusy(true);
    setError("");
    const { error } = await supabase.from(TABLE[item.kind]).delete().eq("id", item.id);
    setBusy(false);
    if (error) return setError(`삭제하지 못했어요. (${error.message})`);
    onChanged();
  }

  const invalid = (item.kind === "meal" && picked.length === 0) || (item.kind === "memo" && !text.trim());

  return (
    <Dialog
      label={`${NAME[item.kind]} 수정`}
      onClose={onClose}
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-0"
    >
      <form onSubmit={save} className="flex flex-col gap-3 p-4">
        <p className="font-bold">{NAME[item.kind]} 수정</p>
        {item.kind === "memo" ? (
          <label className="flex flex-col gap-1 text-t4 font-bold">
            메모
            <textarea rows={6} required maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className={input} />
          </label>
        ) : (
          <Chips
            options={item.kind === "meal" ? FOOD_TAGS : SYMPTOM_TYPES}
            selected={picked}
            onToggle={(value) => setPicked((now) => toggle(now, value))}
          />
        )}
        {item.kind === "symptom" && <LevelPicker value={level} onChange={setLevel} />}
        {meal && <Chips options={AMOUNTS} selected={[amount]} onToggle={setAmount} />}
        <label className="flex flex-col gap-1 text-t4 font-bold">
          {TIME_LABEL[item.kind]}
          <input type="datetime-local" required value={time} onChange={(e) => setTime(e.target.value)} className={input} />
        </label>
        {meal && (
          <label className="flex flex-col gap-1 text-t4 font-bold">
            음식 이름 (선택)
            <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className={input} />
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button className={primaryButton} disabled={busy || invalid}>
            저장
          </button>
          <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>
            닫기
          </button>
        </div>
        {confirming ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="mr-auto text-t4">이 기록을 지울까요?</span>
            <button type="button" className="min-h-11 px-3 font-bold text-red-700" disabled={busy} onClick={remove}>
              삭제하기
            </button>
            <button type="button" className="min-h-11 px-3" disabled={busy} onClick={() => setConfirming(false)}>
              그대로 두기
            </button>
          </div>
        ) : (
          <button type="button" className="min-h-11 self-center px-3 text-t4 text-red-700" onClick={() => setConfirming(true)}>
            이 기록 삭제
          </button>
        )}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
