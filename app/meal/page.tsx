"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useRecordMetrics } from "@/lib/events";
import { AMOUNTS, FOOD_TAGS, checkTime, stillCounting, toInputValue } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { Chips, FreshOnReturn, primaryButton, secondaryButton } from "../components/form";
import PageHeader from "../components/PageHeader";

type Saved = { mealId: string; minutes: number; canStartTimer: boolean };

function MealForm({ initialTime }: { initialTime: string | null }) {
  const router = useRouter();
  const trackSave = useRecordMetrics("meal");
  const [tags, setTags] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [time, setTime] = useState(() => initialTime ?? toInputValue(new Date()));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [replacing, setReplacing] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const checked = checkTime(time);
    if ("problem" in checked) return setError(checked.problem);

    setBusy(true);
    setError("");
    const meal = await supabase
      .from("meals")
      .insert({ eaten_at: checked.iso, tags, amount, name: name.trim() || null })
      .select("id")
      .single();
    if (meal.error) {
      setError(`저장하지 못했어요. (${meal.error.message})`);
      setBusy(false);
      return;
    }
    trackSave();
    // 타이머 시간을 못 읽어도 식사는 이미 저장됐습니다.
    const profile = await supabase.from("profiles").select("timer_minutes").single();
    const minutes = profile.data?.timer_minutes ?? 180;
    setSaved({ mealId: meal.data.id, minutes, canStartTimer: stillCounting(checked.iso, minutes) });
    setBusy(false);
  }

  async function startTimer(confirmed: boolean) {
    if (!saved) return;
    setBusy(true);
    setError("");
    if (!confirmed) {
      const running = await supabase
        .from("timers")
        .select("id")
        .is("closed_at", null)
        .gt("ends_at", new Date().toISOString())
        .maybeSingle();
      if (running.error || running.data) {
        if (running.error) setError(`타이머를 시작하지 못했어요. (${running.error.message})`);
        else setReplacing(true);
        setBusy(false);
        return;
      }
    }
    const { error } = await supabase.rpc("start_timer_from_meal", { p_meal_id: saved.mealId, p_minutes: saved.minutes });
    if (error) {
      setError(`타이머를 시작하지 못했어요. (${error.message})`);
      setBusy(false);
      return;
    }
    router.push("/timer");
  }

  const errorMessage = error && (
    <p role="alert" className="text-red-700">
      {error}
    </p>
  );

  if (saved) {
    return (
      <>
        <p role="status">식사를 기록했어요.</p>
        {replacing ? (
          <>
            <p>진행 중인 타이머를 바꿀까요?</p>
            <button className={primaryButton} disabled={busy} onClick={() => startTimer(true)}>
              바꾸기
            </button>
            <Link href="/" className={secondaryButton}>
              그대로 두기
            </Link>
          </>
        ) : (
          <>
            {saved.canStartTimer && (
              <button className={primaryButton} disabled={busy} onClick={() => startTimer(false)}>
                타이머 시작
              </button>
            )}
            <Link href="/" className={secondaryButton}>
              홈으로
            </Link>
          </>
        )}
        {errorMessage}
      </>
    );
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-t4 font-bold">무엇을 드셨나요?</legend>
        <Chips
          options={FOOD_TAGS}
          selected={tags}
          onToggle={(tag) => setTags((now) => (now.includes(tag) ? now.filter((t) => t !== tag) : [...now, tag]))}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-t4 font-bold">평소보다 얼마나 드셨나요?</legend>
        <Chips options={AMOUNTS} selected={[amount]} onToggle={setAmount} />
      </fieldset>

      <label className="flex flex-col gap-2 text-t4 font-bold">
        다 먹은 시각
        <input
          type="datetime-local"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="min-h-12 rounded-xl bg-gray-100 px-4 py-2 text-t5 font-normal"
        />
      </label>

      <label className="flex flex-col gap-2 text-t4 font-bold">
        음식 이름 (선택)
        <input
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
          className="min-h-12 rounded-xl bg-gray-100 px-4 py-2 text-t5 font-normal"
        />
      </label>

      <button className={primaryButton} disabled={busy || tags.length === 0 || !amount}>
        {busy ? "저장 중" : "저장"}
      </button>
      {errorMessage}
    </form>
  );
}

// + 버튼에서 고른 날짜의 시각을 주소(?time=)로 받습니다.
function Form() {
  const time = useSearchParams().get("time");
  return (
    <FreshOnReturn>
      <MealForm key={time} initialTime={time} />
    </FreshOnReturn>
  );
}

export default function MealPage() {
  return (
    <main data-plain className="mx-auto flex max-w-sm flex-col gap-6 px-5 py-3">
      <PageHeader title="식사 기록" />
      <Suspense>
        <Form />
      </Suspense>
    </main>
  );
}
