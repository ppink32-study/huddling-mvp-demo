"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useUser } from "../components/AuthGate";
import MinuteSelect from "../components/MinuteSelect";
import { secondaryButton } from "../components/form";

function TimerDefault() {
  const user = useUser();
  const [minutes, setMinutes] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    supabase
      .from("profiles")
      .select("timer_minutes")
      .single()
      .then(({ data, error }) => {
        if (!active) return;
        setMessage("");
        setError(error ? `불러오지 못했어요. (${error.message})` : "");
        if (data) setMinutes(data.timer_minutes);
      });
    return () => {
      active = false;
    };
  }, []);

  async function change(next: number) {
    const before = minutes;
    setMinutes(next);
    setMessage("");
    setError("");
    const { error } = await supabase.from("profiles").update({ timer_minutes: next }).eq("user_id", user.id);
    if (error) {
      setMinutes(before);
      setError(`저장하지 못했어요. (${error.message})`);
    } else setMessage("저장됨");
  }

  return (
    <section className="flex flex-col gap-3 border-t border-gray-100 py-5">
      <h2 className="text-t6 font-bold">타이머</h2>
      {minutes === null ? (
        !error && <p>불러오는 중</p>
      ) : (
        <div className="rounded-2xl bg-gray-50 px-4 py-2">
          <MinuteSelect label="타이머 기본 시간" value={minutes} onChange={change} />
        </div>
      )}
      {message && (
        <p role="status" className="text-t4 text-gray-600">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

function Account() {
  const user = useUser();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    // 이 브라우저의 로그인 상태만 지웁니다.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) setError(`로그아웃하지 못했어요. (${error.message})`);
  }

  async function deleteAccount() {
    setBusy(true);
    setError("");
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setError(`계정을 삭제하지 못했어요. (${error.message})`);
      setBusy(false);
      return;
    }
    await signOut();
  }

  return (
    <section className="flex flex-col gap-3 border-t border-gray-100 py-5">
      <h2 className="text-t6 font-bold">계정</h2>
      <p className="rounded-2xl bg-gray-50 px-4 py-4">{user.email}</p>
      <button className={secondaryButton} disabled={busy} onClick={signOut}>
        로그아웃
      </button>
      {confirming ? (
        <div className="flex flex-col gap-3 rounded-xl border border-red-700 p-3">
          <p>계정과 모든 기록이 바로 지워지고 되돌릴 수 없어요. 삭제할까요?</p>
          <button
            className="min-h-13 rounded-xl bg-red-700 px-4 py-3 font-bold text-white disabled:opacity-40"
            disabled={busy}
            onClick={deleteAccount}
          >
            {busy ? "삭제 중" : "모두 삭제하기"}
          </button>
          <button className={secondaryButton} disabled={busy} onClick={() => setConfirming(false)}>
            그대로 두기
          </button>
        </div>
      ) : (
        <button className="py-2 text-red-700 underline" onClick={() => setConfirming(true)}>
          계정 삭제
        </button>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto flex max-w-sm flex-col px-5 py-5">
      <h1 className="pb-4 text-t8 font-bold">설정</h1>
      <TimerDefault />
      <Account />
    </main>
  );
}
