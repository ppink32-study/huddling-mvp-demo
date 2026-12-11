"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useUser } from "../components/AuthGate";
import ComingSoon from "../components/ComingSoon";

export default function SettingsPage() {
  const user = useUser();
  const [error, setError] = useState("");

  async function signOut() {
    // 이 브라우저의 로그인 상태만 지웁니다.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) setError(error.message);
  }

  return (
    <ComingSoon title="설정">
      <p>{user.email}</p>
      <button className="w-full rounded-lg border border-black px-4 py-3 font-semibold" onClick={signOut}>
        로그아웃
      </button>
      {error && (
        <p role="alert" className="text-red-700">
          로그아웃하지 못했어요. ({error})
        </p>
      )}
    </ComingSoon>
  );
}
