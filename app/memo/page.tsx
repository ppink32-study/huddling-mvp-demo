"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { checkTime, toInputValue } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { FreshOnReturn, primaryButton } from "../components/form";

const input = "rounded-lg border border-gray-400 bg-white px-3 py-2 font-normal";

function MemoForm({ initialTime }: { initialTime: string | null }) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [time, setTime] = useState(() => initialTime ?? toInputValue(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const checked = checkTime(time);
    if ("problem" in checked) return setError(checked.problem);

    setBusy(true);
    setError("");
    const { error } = await supabase.from("memos").insert({ noted_at: checked.iso, content: content.trim() });
    // 저장하지 못하면 입력한 내용을 그대로 둡니다.
    if (error) {
      setError(`저장하지 못했어요. (${error.message})`);
      setBusy(false);
      return;
    }
    router.push("/");
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2 font-semibold">
        메모
        <textarea rows={5} required maxLength={1000} value={content} onChange={(e) => setContent(e.target.value)} className={input} />
      </label>
      <label className="flex flex-col gap-2 font-semibold">
        기록 시각
        <input type="datetime-local" required value={time} onChange={(e) => setTime(e.target.value)} className={input} />
      </label>
      <button className={primaryButton} disabled={busy || !content.trim()}>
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

function Form() {
  const time = useSearchParams().get("time");
  return (
    <FreshOnReturn>
      <MemoForm key={time} initialTime={time} />
    </FreshOnReturn>
  );
}

export default function MemoPage() {
  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-bold">메모 기록</h1>
      <Suspense>
        <Form />
      </Suspense>
    </main>
  );
}
