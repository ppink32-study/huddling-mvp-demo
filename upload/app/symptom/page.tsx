"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useRecordMetrics } from "@/lib/events";
import { DAY_MS, SYMPTOM_TYPES, checkTime, elapsedText, noLevelColumn, toInputValue } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { Chips, FreshOnReturn, primaryButton, secondaryButton } from "../components/form";
import LevelPicker from "../components/LevelPicker";
import PageHeader from "../components/PageHeader";

function SymptomForm({ initialTime }: { initialTime: string | null }) {
  const trackSave = useRecordMetrics("symptom");
  const [types, setTypes] = useState<string[]>([]);
  const [level, setLevel] = useState<number | null>(null);
  // 저장은 됐지만 단계는 빠졌을 때
  const [levelLost, setLevelLost] = useState(false);
  const [time, setTime] = useState(() => initialTime ?? toInputValue(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // 저장한 뒤 보여줄 문구
  const [result, setResult] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const checked = checkTime(time);
    if ("problem" in checked) return setError(checked.problem);

    setBusy(true);
    setError("");
    const row = { occurred_at: checked.iso, types };
    let saved = await supabase.from("symptoms").insert({ ...row, level: level ?? undefined });
    if (saved.error && level && noLevelColumn(saved.error)) {
      saved = await supabase.from("symptoms").insert(row);
      setLevelLost(!saved.error);
    }
    if (saved.error) {
      setError(`저장하지 못했어요. (${saved.error.message})`);
      setBusy(false);
      return;
    }
    trackSave();
    // 직전 24시간 안의 가장 최근 식사 (권한 규칙 때문에 내 식사에서만 찾습니다)
    const meal = await supabase
      .from("meals")
      .select("eaten_at")
      .lte("eaten_at", checked.iso)
      .gte("eaten_at", new Date(new Date(checked.iso).getTime() - DAY_MS).toISOString())
      .order("eaten_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (meal.error) setResult("식사 기록은 불러오지 못했어요.");
    else if (meal.data) setResult(`마지막 식사 기록 후 ${elapsedText(meal.data.eaten_at, checked.iso)}`);
    else setResult("연결할 식사 기록이 없어요");
    setBusy(false);
  }

  if (result) {
    return (
      <>
        <p role="status">증상을 기록했어요.</p>
        {levelLost && <p className="text-t4 text-red-700">속 상태 단계는 아직 저장할 수 없어 빼고 기록했어요.</p>}
        <p className="text-t6 font-bold">{result}</p>
        <Link href="/" className={secondaryButton}>
          홈으로
        </Link>
      </>
    );
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-7">
      <fieldset>
        <legend className="mb-4 text-t4 font-bold">지금 속은 어때요?</legend>
        <LevelPicker value={level} onChange={setLevel} />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-t4 font-bold">어떤 불편함이 있나요?</legend>
        <Chips
          options={SYMPTOM_TYPES}
          selected={types}
          onToggle={(type) => setTypes((now) => (now.includes(type) ? now.filter((t) => t !== type) : [...now, type]))}
        />
      </fieldset>

      <label className="flex flex-col gap-2 text-t4 font-bold">
        느낀 시각
        <input
          type="datetime-local"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="min-h-12 rounded-xl bg-gray-100 px-4 py-2 text-t5 font-normal"
        />
      </label>

      <button className={primaryButton} disabled={busy}>
        {busy ? "저장 중" : "저장"}
      </button>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}

// + 버튼에서 고른 날짜의 시각을 주소(?time=)로 받습니다.
function Form() {
  const time = useSearchParams().get("time");
  return (
    <FreshOnReturn>
      <SymptomForm key={time} initialTime={time} />
    </FreshOnReturn>
  );
}

export default function SymptomPage() {
  return (
    <main data-plain className="mx-auto flex max-w-sm flex-col gap-6 px-5 py-3">
      <PageHeader title="증상 기록" />
      <Suspense>
        <Form />
      </Suspense>
    </main>
  );
}
