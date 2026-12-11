"use client";

import { useEffect, useState } from "react";
import { checkTime, timeText, toInputValue } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { primaryButton, secondaryButton } from "./form";
import { TimerIcon } from "./icons";
import MinuteSelect from "./MinuteSelect";

// 권장 간격(분). 이보다 짧은 타이머가 끝났을 때는 '권장 시간'이라고 말하지 않습니다.
const RECOMMENDED_MINUTES = 180;

const description = "text-sm text-gray-600";

type Timer = { id: string; started_at: string; ends_at: string };
type Data = { minutes: number; timer: Timer | null; fetchedAt: number };
/** 시작하거나 바꾸려는 값. start가 비어 있으면 '지금'입니다. */
type Draft = { start: string; minutes: number };

async function fetchData(): Promise<Data> {
  // 권한 규칙 때문에 내 것만 읽힙니다.
  const [profile, timer] = await Promise.all([
    supabase.from("profiles").select("timer_minutes").single(),
    supabase.from("timers").select("id, started_at, ends_at").is("closed_at", null).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (timer.error) throw timer.error;
  return { minutes: profile.data.timer_minutes, timer: timer.data, fetchedAt: Date.now() };
}

const isRunning = (timer: Timer, now: number) => new Date(timer.ends_at).getTime() > now;
const minutesOf = (timer: Timer) =>
  Math.round((new Date(timer.ends_at).getTime() - new Date(timer.started_at).getTime()) / 60000);
const durationText = (minutes: number) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)}시간`, minutes % 60 > 0 && `${minutes % 60}분`].filter(Boolean).join(" ");

function remainingText(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(total / 3600))}:${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
}

/** 입력한 기준 시각을 확인합니다. 이미 끝난 타이머는 만들지 않습니다. */
function checkDraft({ start, minutes }: Draft): { iso: string | null } | { problem: string } {
  if (!start) return { iso: null };
  const checked = checkTime(start);
  if ("problem" in checked) return checked;
  if (new Date(checked.iso).getTime() + minutes * 60000 <= Date.now()) {
    return { problem: "이 시각부터 세면 이미 끝난 타이머예요. 식사 시각이나 시간을 바꿔 주세요." };
  }
  return checked;
}

function DraftFields({ draft, onChange }: { draft: Draft; onChange: (draft: Draft) => void }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        식사 시각
        <input
          type="datetime-local"
          required
          value={draft.start}
          onChange={(e) => onChange({ ...draft, start: e.target.value })}
          className="rounded-lg border border-gray-400 bg-white px-3 py-2"
        />
      </label>
      <MinuteSelect value={draft.minutes} onChange={(minutes) => onChange({ ...draft, minutes })} />
    </>
  );
}

export default function TimerCard() {
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // 시작 전 화면에서 시각·시간을 바꾸는 중
  const [custom, setCustom] = useState<Draft | null>(null);
  // 진행 중인 타이머의 '시간 변경'
  const [editing, setEditing] = useState<Draft | null>(null);
  // 교체 확인 중이면, 새로 시작하려는 값
  const [replacing, setReplacing] = useState<Draft | null>(null);
  const [menu, setMenu] = useState(false);

  function show(next: Data) {
    setData(next);
    setNow(next.fetchedAt);
  }

  useEffect(() => {
    let active = true;
    fetchData().then(
      (next) => {
        if (!active) return;
        setData(next);
        setNow(next.fetchedAt);
        setError("");
      },
      (e) => active && setError(e.message),
    );
    return () => {
      active = false;
    };
  }, []);

  // 1초마다 남은 시간을 다시 계산합니다.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  /** 저장하고 최신 상태를 다시 읽습니다. */
  async function save(request: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    setError("");
    try {
      const { error } = await request();
      if (error) throw error;
      show(await fetchData());
      setCustom(null);
      setEditing(null);
      setReplacing(null);
    } catch (e) {
      setError(`저장하지 못했어요. (${(e as { message: string }).message})`);
    } finally {
      setBusy(false);
    }
  }

  function startNew(draft: Draft) {
    const checked = checkDraft(draft);
    if ("problem" in checked) return setError(checked.problem);
    return save(() =>
      checked.iso
        ? supabase.rpc("start_timer_at", { p_minutes: draft.minutes, p_started_at: checked.iso })
        : supabase.rpc("start_timer", { p_minutes: draft.minutes }),
    );
  }

  async function start(draft: Draft) {
    const checked = checkDraft(draft);
    if ("problem" in checked) return setError(checked.problem);
    setBusy(true);
    setError("");
    try {
      // 다른 기기나 탭에서 이미 시작한 타이머가 있으면 먼저 물어봅니다.
      const latest = await fetchData();
      if (latest.timer && isRunning(latest.timer, latest.fetchedAt)) {
        show(latest);
        setReplacing(draft);
        setBusy(false);
        return;
      }
    } catch (e) {
      setError(`저장하지 못했어요. (${(e as { message: string }).message})`);
      setBusy(false);
      return;
    }
    await startNew(draft);
  }

  function change(id: string, draft: Draft) {
    const checked = checkDraft(draft);
    if ("problem" in checked) return setError(checked.problem);
    return save(() =>
      supabase.rpc("change_timer_at", { p_id: id, p_minutes: draft.minutes, p_started_at: checked.iso }),
    );
  }

  const close = (id: string) =>
    save(() => supabase.from("timers").update({ closed_at: new Date().toISOString() }).eq("id", id));

  function body() {
    if (!data) return <p>{error ? "타이머를 불러오지 못했어요." : "불러오는 중"}</p>;
    const { timer } = data;

    if (replacing) {
      return (
        <>
          <p>진행 중인 타이머를 바꿀까요?</p>
          <div className="grid grid-cols-2 gap-3">
            <button className={primaryButton} disabled={busy} onClick={() => startNew(replacing)}>
              바꾸기
            </button>
            <button className={secondaryButton} disabled={busy} onClick={() => setReplacing(null)}>
              그대로 두기
            </button>
          </div>
        </>
      );
    }

    if (!timer) {
      const draft = custom ?? { start: "", minutes: data.minutes };
      return (
        <>
          <p className={description}>식사를 마쳤다면 타이머를 시작해 보세요.</p>
          {custom ? (
            <DraftFields draft={custom} onChange={setCustom} />
          ) : (
            <div className="flex items-center justify-between">
              <p className="text-2xl font-bold text-brand">{durationText(data.minutes)}</p>
              <button
                className="min-h-11 px-2 text-sm underline"
                onClick={() => setCustom({ start: toInputValue(new Date()), minutes: data.minutes })}
              >
                시각·시간 바꾸기
              </button>
            </div>
          )}
          <button className={primaryButton} disabled={busy} onClick={() => start(draft)}>
            타이머 시작
          </button>
        </>
      );
    }

    if (!isRunning(timer, now)) {
      return (
        <>
          <div role="status">
            <p className="text-lg font-bold text-brand">타이머 완료</p>
            <p className={description}>
              {minutesOf(timer) >= RECOMMENDED_MINUTES ? "설정한 식후 권장 시간이 지났어요." : "설정한 시간이 지났어요."}
            </p>
          </div>
          <button className={primaryButton} disabled={busy} onClick={() => start({ start: "", minutes: data.minutes })}>
            새로운 타이머 시작
          </button>
        </>
      );
    }

    const startedAt = new Date(timer.started_at).getTime();
    const endsAt = new Date(timer.ends_at).getTime();
    const progress = Math.min(100, Math.max(0, ((now - startedAt) / (endsAt - startedAt)) * 100));
    return (
      <>
        <div>
          <p className={description}>눕기까지 남은 권장 시간</p>
          <p role="timer" className="text-4xl font-bold tabular-nums text-brand">
            {remainingText(endsAt - now)}
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="지난 시간"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="h-1 rounded-full bg-gray-300"
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} />
        </div>
        <p className={`flex justify-between ${description}`}>
          <span>식사 {timeText(timer.started_at)}</span>
          <span>종료 {timeText(timer.ends_at)}</span>
        </p>
        {editing && (
          <>
            <DraftFields draft={editing} onChange={setEditing} />
            <div className="grid grid-cols-2 gap-3">
              <button className={primaryButton} disabled={busy} onClick={() => change(timer.id, editing)}>
                저장
              </button>
              <button
                className={secondaryButton}
                disabled={busy}
                onClick={() => {
                  setEditing(null);
                  setError("");
                }}
              >
                닫기
              </button>
            </div>
          </>
        )}
      </>
    );
  }

  const running = data?.timer && isRunning(data.timer, now) && !replacing ? data.timer : null;

  return (
    <section aria-label="타이머" className="flex flex-col gap-3 rounded-2xl bg-brand-soft p-4">
      <div className="relative flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-bold text-brand">
          <TimerIcon />
          식후 타이머
        </h2>
        {running && (
          <button
            aria-label="타이머 더보기"
            aria-expanded={menu}
            className="-my-2 size-11 text-xl font-bold text-brand"
            onClick={() => setMenu((open) => !open)}
          >
            ⋯
          </button>
        )}
        {running && menu && (
          <ul className="absolute right-0 top-9 z-10 w-36 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
            <li>
              <button
                className="min-h-11 w-full px-4 text-left"
                onClick={() => {
                  setMenu(false);
                  setEditing({ start: toInputValue(new Date(running.started_at)), minutes: minutesOf(running) });
                }}
              >
                시간 변경
              </button>
            </li>
            <li>
              <button
                className="min-h-11 w-full px-4 text-left text-red-700"
                disabled={busy}
                onClick={() => {
                  setMenu(false);
                  setEditing(null);
                  close(running.id);
                }}
              >
                타이머 취소
              </button>
            </li>
          </ul>
        )}
      </div>
      {body()}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {data ? error : `새로고침해 주세요. (${error})`}
        </p>
      )}
    </section>
  );
}
