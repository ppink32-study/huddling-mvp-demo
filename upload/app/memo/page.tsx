"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { checkTime, toInputValue } from "@/lib/records";
import { supabase } from "@/lib/supabase";
import { FreshOnReturn, primaryButton } from "../components/form";
import PageHeader from "../components/PageHeader";

const input = "min-h-12 rounded-xl bg-gray-100 px-4 py-2 text-t5 font-normal";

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
      <label className="flex flex-col gap-2 text-t4 font-bold">
        메모
        <textarea rows={5} required maxLength={1000} value={content} onChange={(e) => setContent(e.target.value)} className={input} />
      </label>
      <label className="flex flex-col gap-2 text-t4 font-bold">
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
    <main data-plain className="mx-auto flex max-w-sm flex-col gap-6 px-5 py-3">
      <PageHeader title="메모 기록" />
      <Suspense>
        <Form />
      </Suspense>
    </main>
  );
}
