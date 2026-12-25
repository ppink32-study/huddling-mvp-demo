"use client";

import { RiMoreFill } from "@remixicon/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { checkTime, timeText, toInputValue } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { clock, durationText, fetchData, isRunning, minutesLeft, minutesOf, type Data, type Draft } from "@/lib/timer";
import { primaryButton, secondaryButton } from "../components/form";
import { BackIcon, CloseIcon, MealIcon, MemoIcon, PlayIcon, StopIcon, TimerIcon } from "../components/icons";
import MinuteSelect from "../components/MinuteSelect";

// 권장 간격(분). 이보다 짧은 타이머가 끝났을 때는 '권장 시간'이라고 말하지 않습니다.
const RECOMMENDED_MINUTES = 180;

const round = "flex shrink-0 items-center justify-center rounded-full disabled:opacity-40";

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
          className="min-h-12 rounded-xl bg-gray-100 px-4 py-2"
        />
      </label>
      <MinuteSelect value={draft.minutes} onChange={(minutes) => onChange({ ...draft, minutes })} />
    </>
  );
}

/** 남은 시간에 따라 바뀌는 배경 캐릭터(public/timer)와 진행 띠의 색 (가정) */
const MOODS = {
  red: "#e8645a",
  orange: "#ef8f55",
  yellow: "#f8d772",
  green: "#6fe9b8",
};
type Mood = keyof typeof MOODS;

// 배경 그림(390×844)의 둥근 머리와 중심을 맞춥니다.
const CX = 194.5;
const CY = 597.5;
/** 왼쪽 수평에서부터 t도 돌아간 곳의 좌표 */
const point = (radius: number, t: number) => {
  const a = (t * Math.PI) / 180;
  return [(CX - radius * Math.cos(a)).toFixed(2), (CY - radius * Math.sin(a)).toFixed(2)];
};
const arc = (radius: number, from: number, to: number) =>
  `M${point(radius, from).join(" ")}A${radius} ${radius} 0 0 1 ${point(radius, to).join(" ")}`;

/** 배경, 눈금, 지난 시간을 보여주는 띠 */
function Scene({ mood, percent, label }: { mood: Mood; percent: number; label: string }) {
  // 화면 밖에서 시작해, 지난 시간만큼 오른쪽으로 늘어납니다.
  const end = 62 + 62 * (percent / 100);
  const [x, y] = point(274, end);
  return (
    <div
      role="progressbar"
      aria-label="지난 시간"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="absolute inset-0"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/timer/${mood}.svg`} alt="" className="size-full object-cover object-bottom" />
      <svg aria-hidden viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" fill="none">
        {Array.from({ length: 91 }, (_, i) => {
          const [x1, y1] = point(i % 10 === 5 ? 229 : 234, i * 2);
          const [x2, y2] = point(246, i * 2);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="white" strokeOpacity={i % 10 === 5 ? 0.9 : 0.45} strokeWidth="1.5" />;
        })}
        <path d={arc(274, 0, 180)} stroke="white" strokeOpacity="0.08" strokeWidth="38" strokeLinecap="round" />
        <path d={arc(274, 0, end)} stroke={MOODS[mood]} strokeWidth="38" strokeLinecap="round" />
        <circle cx={x} cy={y} r="14" fill="white" />
        {label && (
          <>
            <path id="band" d={arc(269, 0, end - 6)} />
            <text fill="#17181a" fontSize="15" fontWeight="700">
              <textPath href="#band" startOffset="100%" textAnchor="end">
                {label}
              </textPath>
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

/** 배경 위의 흰 카드 */
function Info({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-[20px] bg-white p-4 text-gray-900">
      <p className="flex items-center gap-1.5 text-t3 text-gray-600">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-t8 font-bold tabular-nums">{value}</p>
    </div>
  );
}

export default function TimerPage() {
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
  // 취소를 한 번 더 묻는 중
  const [canceling, setCanceling] = useState(false);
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

  const timer = data?.timer ?? null;
  const running = timer && isRunning(timer, now) ? timer : null;
  const done = Boolean(timer && !running);
  const draft = custom ?? { start: "", minutes: data?.minutes ?? 180 };
  // 지난 시간의 비율
  const percent = running
    ? Math.min(100, Math.max(0, ((now - new Date(running.started_at).getTime()) / (minutesOf(running) * 60000)) * 100))
    : done
      ? 100
      : 0;
  const mood: Mood = !running ? "green" : percent < 100 / 3 ? "red" : percent < 200 / 3 ? "orange" : "yellow";
  const passed = running ? Math.floor((now - new Date(running.started_at).getTime()) / 60000) : 0;
  const askEdit = () => {
    setMenu(false);
    if (running) setEditing({ start: toInputValue(new Date(running.started_at)), minutes: minutesOf(running) });
    else setCustom({ start: toInputValue(new Date()), minutes: draft.minutes });
  };
  const form = editing ?? custom;
  const closeForm = () => {
    setEditing(null);
    setCustom(null);
    setError("");
  };

  const panel = "flex flex-col gap-3 rounded-[20px] bg-white p-4 text-gray-900 shadow-lg";
  const side = `${round} size-14 bg-white/35 text-white`;
  const center = `${round} size-20 bg-brand text-white shadow-lg`;

  return (
    <main data-dark className="relative mx-auto h-[min(100dvh,52.75rem)] min-h-[42rem] max-w-sm overflow-hidden text-white">
      <Scene mood={mood} percent={percent} label={passed > 0 ? `${durationText(passed)} 지남` : ""} />

      <div className="relative flex h-full flex-col px-5 pb-8 pt-4">
        <header className="flex items-center justify-between">
          <Link href="/" aria-label="홈으로 돌아가기" className={`${round} size-11 bg-white/10`}>
            <BackIcon className="size-6" />
          </Link>
          <h1 className="text-t6 font-bold">식후 타이머</h1>
          <button
            aria-label="타이머 더보기"
            aria-expanded={menu}
            className={`${round} size-11 bg-white/10`}
            disabled={!data}
            onClick={() => setMenu((open) => !open)}
          >
            <RiMoreFill aria-hidden className="size-6" />
          </button>
        </header>
        {menu && (
          <ul className="absolute right-5 top-[4.25rem] z-10 w-40 overflow-hidden rounded-2xl bg-white text-t5 text-gray-900 shadow-lg">
            <li>
              <button className="min-h-12 w-full px-4 text-left" onClick={askEdit}>
                시간 변경
              </button>
            </li>
            {running && (
              <li>
                <button
                  className="min-h-12 w-full px-4 text-left text-red-700"
                  onClick={() => {
                    setMenu(false);
                    setEditing(null);
                    setCanceling(true);
                  }}
                >
                  타이머 취소
                </button>
              </li>
            )}
          </ul>
        )}

        <div className="absolute inset-x-5 bottom-[64%] top-16 flex flex-col items-center justify-center gap-2 text-center">
          <p className="text-t8 text-gray-300" role="status">
            {!data
              ? error
                ? "타이머를 불러오지 못했어요."
                : "불러오는 중"
              : running
                ? "남은 시간"
                : done
                  ? "타이머 완료"
                  : "식사를 마쳤다면"}
          </p>
          <p
            role="timer"
            aria-label={running ? `${durationText(minutesLeft(running, now))} 남음` : undefined}
            className="text-[4.5rem] font-bold leading-none tabular-nums"
          >
            {!data ? "-:--" : running ? clock(minutesLeft(running, now)) : done ? "0:00" : clock(draft.minutes)}
          </p>
          {done && timer && (
            <p className="text-t4 text-gray-300">
              {minutesOf(timer) >= RECOMMENDED_MINUTES ? "설정한 식후 권장 시간이 지났어요." : "설정한 시간이 지났어요."}
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-white px-4 py-2 text-t4 text-red-700">
              {data ? error : `새로고침해 주세요. (${error})`}
            </p>
          )}
        </div>

        {data && (
          <div className="mt-auto flex flex-col gap-5">
            {replacing ? (
              <div className={panel}>
                <p className="font-bold">진행 중인 타이머를 바꿀까요?</p>
                <div className="grid grid-cols-2 gap-3">
                  <button className={primaryButton} disabled={busy} onClick={() => startNew(replacing)}>
                    바꾸기
                  </button>
                  <button className={secondaryButton} disabled={busy} onClick={() => setReplacing(null)}>
                    그대로 두기
                  </button>
                </div>
              </div>
            ) : canceling && running ? (
              <div className={panel}>
                <p className="font-bold">타이머를 취소할까요?</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    className={primaryButton}
                    disabled={busy}
                    onClick={async () => {
                      await close(running.id);
                      setCanceling(false);
                    }}
                  >
                    취소하기
                  </button>
                  <button className={secondaryButton} disabled={busy} onClick={() => setCanceling(false)}>
                    계속하기
                  </button>
                </div>
              </div>
            ) : form ? (
              <div className={panel}>
                <DraftFields draft={form} onChange={editing ? setEditing : setCustom} />
                <div className="grid grid-cols-2 gap-3">
                  <button
                    className={primaryButton}
                    disabled={busy}
                    onClick={() => (editing && running ? change(running.id, editing) : start(form))}
                  >
                    {editing ? "저장" : "이대로 시작"}
                  </button>
                  <button className={secondaryButton} disabled={busy} onClick={closeForm}>
                    닫기
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Info
                    icon={<MealIcon className="size-4 text-meal" />}
                    label="식사 시각"
                    value={running ? timeText(running.started_at) : "지금"}
                  />
                  <Info
                    icon={<TimerIcon className="size-4 text-symptom" />}
                    label={running ? "종료 시각" : "타이머 시간"}
                    value={running ? timeText(running.ends_at) : durationText(draft.minutes)}
                  />
                </div>
                <div className="flex items-center justify-center gap-4">
                  <button aria-label="시간 변경" className={side} disabled={busy} onClick={askEdit}>
                    <MemoIcon className="size-6" />
                  </button>
                  {running ? (
                    <button aria-label="타이머 취소" className={center} disabled={busy} onClick={() => setCanceling(true)}>
                      <StopIcon className="size-8" />
                    </button>
                  ) : (
                    <button
                      aria-label="타이머 시작"
                      className={center}
                      disabled={busy}
                      onClick={() => start({ start: "", minutes: draft.minutes })}
                    >
                      <PlayIcon className="size-9" />
                    </button>
                  )}
                  <Link href="/" aria-label="닫고 홈으로" className={side}>
                    <CloseIcon className="size-6" />
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
