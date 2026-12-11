"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useUser } from "../components/AuthGate";
import { useMarkConsented } from "../components/ConsentGate";

const button = "w-full rounded-lg border border-black px-4 py-3 font-semibold disabled:opacity-40";

// 동의 문구는 아직 확정 전인 초안입니다.
export default function ConsentPage() {
  const user = useUser();
  const markConsented = useMarkConsented();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function agree() {
    setSaving(true);
    setError("");
    const { error } = await supabase.from("profiles").insert({ user_id: user.id });
    // 23505: 이미 동의 기록이 있음 (다른 탭에서 먼저 누른 경우)
    if (error && error.code !== "23505") {
      setError(error.message);
      setSaving(false);
      return;
    }
    markConsented();
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-bold">건강 정보 수집 동의</h1>

      <section>
        <h2 className="font-semibold">저장하는 것</h2>
        <ul className="list-disc pl-5">
          <li>이메일 주소</li>
          <li>식사 기록 (먹은 시각, 음식 유형, 양, 음식 이름)</li>
          <li>증상 기록 (증상 종류, 느낀 시각)</li>
          <li>타이머 사용 기록과 앱 이용 횟수</li>
        </ul>
      </section>

      <section>
        <h2 className="font-semibold">보는 사람</h2>
        <p>다른 이용자는 내 기록을 볼 수 없어요. 의료진이나 가족에게 공유하는 기능도 없어요.</p>
      </section>

      <section>
        <h2 className="font-semibold">알아 두세요</h2>
        <p>이 서비스는 의료 판단을 대신하지 않아요. 진단이나 치료는 의료진과 상담해 주세요.</p>
      </section>

      <button className={`${button} bg-black text-white`} onClick={agree} disabled={saving}>
        {saving ? "저장 중" : "동의하고 시작"}
      </button>
      {error && (
        <p role="alert" className="text-red-700">
          저장하지 못했어요. 다시 눌러 주세요. ({error})
        </p>
      )}
      <button className={button} onClick={() => supabase.auth.signOut({ scope: "local" })} disabled={saving}>
        로그아웃
      </button>
    </main>
  );
}
