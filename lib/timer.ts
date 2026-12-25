// 타이머 화면과 홈의 타이머 카드가 함께 쓰는 것
import { supabase } from "./supabase";

export type Timer = { id: string; started_at: string; ends_at: string };
export type Data = { minutes: number; timer: Timer | null; fetchedAt: number };
/** 시작하거나 바꾸려는 값. start가 비어 있으면 '지금'입니다. */
export type Draft = { start: string; minutes: number };

export async function fetchData(): Promise<Data> {
  // 권한 규칙 때문에 내 것만 읽힙니다.
  const [profile, timer] = await Promise.all([
    supabase.from("profiles").select("timer_minutes").single(),
    supabase.from("timers").select("id, started_at, ends_at").is("closed_at", null).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (timer.error) throw timer.error;
  return { minutes: profile.data.timer_minutes, timer: timer.data, fetchedAt: Date.now() };
}

export const isRunning = (timer: Timer, now: number) => new Date(timer.ends_at).getTime() > now;
export const minutesOf = (timer: Timer) =>
  Math.round((new Date(timer.ends_at).getTime() - new Date(timer.started_at).getTime()) / 60000);
export const durationText = (minutes: number) =>
  [minutes >= 60 && `${Math.floor(minutes / 60)}시간`, minutes % 60 > 0 && `${minutes % 60}분`].filter(Boolean).join(" ");

/** 분을 "1:23" 모양으로 */
export const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

/** 끝날 때까지 남은 분. 1분보다 적게 남아도 1분으로 보여줍니다. */
export const minutesLeft = (timer: Timer, now: number) =>
  Math.max(1, Math.ceil((new Date(timer.ends_at).getTime() - now) / 60000));
