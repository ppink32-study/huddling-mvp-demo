"use client";

import { useEffect, useState } from "react";
import { recordDay } from "@/lib/day";
import { DAY_MS, type Meal, type Memo, type Symptom } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import AddButton from "./AddButton";
import Calendar from "./Calendar";
import Dialog from "./Dialog";
import { secondaryButton } from "./form";
import { CloseIcon, TrashIcon } from "./icons";
import RecordSheet, { TABLE } from "./RecordSheet";
import Timeline, { type Item } from "./Timeline";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

type Day = { meals: Meal[]; symptoms: Symptom[]; memos: Memo[] };

/** 기록일 하루: 그날 새벽 4시부터 다음 날 새벽 4시까지 */
async function fetchDay(day: Date): Promise<Day> {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 4);
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 4).toISOString();
  const [meals, symptoms, memos] = await Promise.all([
    // 증상과 연결하려고 전날 식사까지 읽습니다.
    supabase
      .from("meals")
      .select("id, eaten_at, tags, amount, name")
      .gte("eaten_at", new Date(start.getTime() - DAY_MS).toISOString())
      .lt("eaten_at", end),
    supabase.from("symptoms").select("*").gte("occurred_at", start.toISOString()).lt("occurred_at", end),
    supabase.from("memos").select("id, noted_at, content").gte("noted_at", start.toISOString()).lt("noted_at", end),
  ]);
  if (meals.error) throw meals.error;
  if (symptoms.error) throw symptoms.error;
  if (memos.error) throw memos.error;
  return { meals: meals.data, symptoms: symptoms.data, memos: memos.data };
}

function toItems({ meals, symptoms, memos }: Day, day: number): Item[] {
  return [
    ...meals
      .filter((meal) => recordDay(new Date(meal.eaten_at)).getTime() === day)
      .map((meal): Item => ({ kind: "meal", id: meal.id, at: meal.eaten_at, meal })),
    ...symptoms.map((symptom): Item => ({ kind: "symptom", id: symptom.id, at: symptom.occurred_at, symptom })),
    ...memos.map((memo): Item => ({ kind: "memo", id: memo.id, at: memo.noted_at, memo })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

/** 고른 기록을 지웁니다. 지우지 못한 것이 있으면 오류를 던집니다. */
async function removeItems(items: Item[]) {
  const results = await Promise.all(
    (["meal", "symptom", "memo"] as const).map(async (kind) => {
      const ids = items.filter((item) => item.kind === kind).map((item) => item.id);
      if (!ids.length) return null;
      return (await supabase.from(TABLE[kind]).delete().in("id", ids)).error;
    }),
  );
  const failed = results.find((error) => error);
  if (failed) throw failed;
}

/** 홈 화면: 제목, 타이머, 달력, 타임라인, + 버튼, 편집 모드 */
export default function Records({ timer }: { timer: React.ReactNode }) {
  const [today] = useState(() => recordDay(new Date()));
  const [day, setDay] = useState(today);
  const key = day.getTime();
  const [result, setResult] = useState<{ key: number; data?: Day; error?: string } | null>(null);
  // 숫자가 바뀌면 타임라인과 달력을 다시 읽습니다.
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Item | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    fetchDay(new Date(key)).then(
      (data) => active && setResult({ key, data }),
      (e) => active && setResult({ key, error: e.message }),
    );
    return () => {
      active = false;
    };
  }, [key, version]);

  // 다른 날짜의 결과는 보여주지 않습니다.
  const current = result?.key === key ? result : null;
  const items = current?.data ? toItems(current.data, key) : [];
  const chosen = items.filter((item) => selected.has(item.id));
  const reload = () => setVersion((n) => n + 1);

  function stopEditing() {
    setEditing(false);
    setSelected(new Set());
    setConfirming(false);
    setDeleteError("");
  }

  function selectDay(next: Date) {
    if (next.getTime() === key) return;
    stopEditing();
    setDay(next);
  }

  function press(item: Item) {
    if (!editing) return setOpen(item);
    setSelected((now) => {
      const next = new Set(now);
      if (!next.delete(item.id)) next.add(item.id);
      return next;
    });
  }

  async function remove() {
    setBusy(true);
    setDeleteError("");
    try {
      await removeItems(chosen);
      stopEditing();
    } catch (e) {
      // 선택은 그대로 두고 다시 시도할 수 있게 합니다.
      setDeleteError(`삭제하지 못했어요. (${(e as { message: string }).message})`);
    }
    setBusy(false);
    reload();
  }

  const isToday = key === today.getTime();
  const dayName = isToday ? "오늘" : `${day.getMonth() + 1}월 ${day.getDate()}일`;

  return (
    <>
      <header className="flex items-center justify-between">
        <h1 className="text-t8 font-bold">나의 기록</h1>
        <button
          className="min-h-9 rounded-full bg-gray-50 px-4 text-t4 font-medium disabled:text-disabled"
          disabled={!editing && items.length === 0}
          onClick={() => (editing ? stopEditing() : setEditing(true))}
        >
          {editing ? "완료" : "편집"}
        </button>
      </header>

      {timer}

      <Calendar today={today} selected={day} onSelect={selectDay} version={version} />

      <section aria-label="타임라인" className="flex flex-col gap-3 pb-16">
        <div className="flex items-baseline justify-between">
          <h2 className="text-t6 font-bold">
            {day.getMonth() + 1}월 {day.getDate()}일{" "}
            <span className="text-t4 font-normal text-gray-500">({WEEKDAYS[day.getDay()]})</span>
          </h2>
          {current?.data && <p className="text-t4 text-gray-500">{items.length}개 기록</p>}
        </div>
        {!current ? (
          <p>불러오는 중</p>
        ) : !current.data ? (
          <>
            <p role="alert" className="text-red-700">
              기록을 불러오지 못했어요. ({current.error})
            </p>
            <button className={secondaryButton} onClick={reload}>
              다시 시도
            </button>
          </>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-gray-200 px-5 py-8 text-center">
            <p className="text-t4 font-medium text-gray-500">아직 기록이 없어요.</p>
            <p className="text-t3 text-gray-500">+ 버튼을 눌러 {dayName}의 식사와 증상을 기록해 보세요.</p>
          </div>
        ) : (
          <Timeline
            items={items}
            meals={current.data.meals}
            day={key}
            editing={editing}
            selected={selected}
            onPress={press}
            onSwipe={(item) => {
              setEditing(true);
              setSelected(new Set([item.id]));
            }}
          />
        )}
      </section>

      {!editing && <AddButton day={day} />}

      {editing && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-300 bg-white pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex h-16 max-w-sm items-center justify-between px-4">
            <button aria-label="편집 끝내기" className="flex size-11 items-center justify-center" onClick={stopEditing}>
              <CloseIcon />
            </button>
            <p role="status" className="font-bold">
              {chosen.length}개 선택됨
            </p>
            <button
              aria-label="선택한 기록 삭제"
              className="flex size-11 items-center justify-center text-red-700 disabled:opacity-30"
              disabled={chosen.length === 0}
              onClick={() => setConfirming(true)}
            >
              <TrashIcon />
            </button>
          </div>
        </div>
      )}

      {confirming && (
        <Dialog
          label="삭제 확인"
          onClose={() => !busy && setConfirming(false)}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-0"
        >
          <div className="flex flex-col gap-3 p-4">
            <p className="font-bold">선택한 기록 {chosen.length}개를 삭제할까요?</p>
            <p className="text-t4 text-gray-600">삭제한 기록은 복구할 수 없으며 관련 통계도 변경돼요.</p>
            {deleteError && (
              <p role="alert" className="text-t4 text-red-700">
                {deleteError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button className={secondaryButton} disabled={busy} onClick={() => setConfirming(false)}>
                취소
              </button>
              <button
                className="min-h-13 rounded-xl bg-red-700 px-4 py-3 font-bold text-white disabled:opacity-40"
                disabled={busy}
                onClick={remove}
              >
                {busy ? "삭제 중" : deleteError ? "다시 시도" : "삭제"}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {open && (
        <RecordSheet
          item={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            reload();
          }}
        />
      )}
    </>
  );
}
