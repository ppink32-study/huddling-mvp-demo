"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// 30분~5시간, 10분 단위
const MINUTE_OPTIONS = Array.from({ length: 28 }, (_, i) => 30 + i * 10);

// 남은 시간이 이 이하면 '종료 임박' 문구를 보여줍니다.
const ALMOST_DONE_MS = 10 * 60 * 1000;

const primary = "rounded-xl bg-[#5f755f] px-4 py-3 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-gray-300 px-4 py-3 disabled:opacity-50";
const title = "text-lg font-bold";
const description = "text-sm text-gray-600";

type Timer = { id: string; started_at: string; ends_at: string };
type Data = { minutes: number; timer: Timer | null; fetchedAt: number };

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

function remainingText(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(total / 3600))}:${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
}

function MinuteSelect({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      시간
      <select
        className="rounded-lg border border-gray-400 bg-white px-3 py-2"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {MINUTE_OPTIONS.map((minutes) => (
          <option key={minutes} value={minutes}>
            {minutes}분
          </option>
        ))}
      </select>
    </label>
  );
}

export default function TimerCard() {
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // 시작 전 화면에서 고른 시간 (고르기 전에는 저장된 값)
  const [picked, setPicked] = useState<number | null>(null);
  // '시간 변경'을 누른 동안 고른 시간
  const [editing, setEditing] = useState<number | null>(null);
  // 교체 확인 중이면, 새로 시작하려는 시간
  const [replacing, setReplacing] = useState<number | null>(null);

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
      setEditing(null);
      setReplacing(null);
      setPicked(null);
    } catch (e) {
      setError((e as { message: string }).message);
    } finally {
      setBusy(false);
    }
  }

  const startNew = (minutes: number) => save(() => supabase.rpc("start_timer", { p_minutes: minutes }));
  const close = (id: string) =>
    save(() => supabase.from("timers").update({ closed_at: new Date().toISOString() }).eq("id", id));

  async function start(minutes: number) {
    setBusy(true);
    setError("");
    try {
      // 다른 기기나 탭에서 이미 시작한 타이머가 있으면 먼저 물어봅니다.
      const latest = await fetchData();
      if (latest.timer && isRunning(latest.timer, latest.fetchedAt)) {
        show(latest);
        setReplacing(minutes);
        setBusy(false);
        return;
      }
    } catch (e) {
      setError((e as { message: string }).message);
      setBusy(false);
      return;
    }
    await startNew(minutes);
  }

  function body() {
    if (!data) return <p>{error ? "타이머를 불러오지 못했어요." : "불러오는 중"}</p>;
    const { timer } = data;

    if (replacing !== null) {
      return (
        <>
          <p>진행 중인 타이머를 바꿀까요?</p>
          <div className="grid grid-cols-2 gap-3">
            <button className={primary} disabled={busy} onClick={() => startNew(replacing)}>
              바꾸기
            </button>
            <button className={secondary} disabled={busy} onClick={() => setReplacing(null)}>
              그대로 두기
            </button>
          </div>
        </>
      );
    }

    if (!timer) {
      const minutes = picked ?? data.minutes;
      return (
        <>
          <h2 className={title}>식사를 마치셨나요?</h2>
          <p className={description}>속 편안한 하루를 위해 식사 후 3시간 동안 눕지 않는 것을 권장해요.</p>
          <MinuteSelect value={minutes} onChange={setPicked} />
          <button className={primary} disabled={busy} onClick={() => start(minutes)}>
            타이머 시작
          </button>
        </>
      );
    }

    if (!isRunning(timer, now)) {
      return (
        <>
          <div role="status" className="flex flex-col items-center gap-3 pt-2 text-center">
            <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-[#e8eee2] text-2xl text-[#5f755f]">
              ✓
            </span>
            <h2 className={title}>설정한 시간이 지났어요.</h2>
            <p className={description}>오늘도 속 편안한 하루를 보내세요.</p>
          </div>
          <button className={secondary} disabled={busy} onClick={() => start(data.minutes)}>
            새로운 타이머 시작
          </button>
        </>
      );
    }

    const endsAt = new Date(timer.ends_at);
    const remaining = endsAt.getTime() - now;
    const almostDone = remaining <= ALMOST_DONE_MS;
    return (
      <>
        <h2 className={title}>{almostDone ? "조금만 더 여유를 가져봐요." : "속에도 휴식이 필요해요."}</h2>
        <p role="timer" className="pt-2 text-center text-4xl font-bold tabular-nums">
          {remainingText(remaining)}
        </p>
        <p className={`text-center ${description}`}>
          {endsAt.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })} 종료 예정
        </p>
        <p className={description}>
          {almostDone ? "설정한 시간이 얼마 남지 않았어요." : "바로 눕기보다 가볍게 움직이거나 앉아서 쉬어보세요."}
        </p>
        {editing === null ? (
          <div className="grid grid-cols-2 gap-3">
            <button className={secondary} disabled={busy} onClick={() => setEditing(data.minutes)}>
              시간 변경
            </button>
            <button className={secondary} disabled={busy} onClick={() => close(timer.id)}>
              취소
            </button>
          </div>
        ) : (
          <>
            <MinuteSelect value={editing} onChange={setEditing} />
            <p className="text-sm text-gray-600">시작한 때부터 다시 계산해요.</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                className={primary}
                disabled={busy}
                onClick={() => save(() => supabase.rpc("change_timer", { p_id: timer.id, p_minutes: editing }))}
              >
                저장
              </button>
              <button className={secondary} disabled={busy} onClick={() => setEditing(null)}>
                닫기
              </button>
            </div>
          </>
        )}
      </>
    );
  }

  return (
    <section aria-label="타이머" className="flex flex-col gap-3 rounded-2xl border border-gray-200 p-4">
      {body()}
      {error && (
        <p role="alert" className="text-red-700">
          {data ? "저장하지 못했어요." : "새로고침해 주세요."} ({error})
        </p>
      )}
    </section>
  );
}
