"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const UserContext = createContext<User | null>(null);

/** 로그인한 사용자. AuthGate 안의 화면에서만 씁니다. */
export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error("AuthGate 안에서만 쓸 수 있습니다.");
  return user;
}

const input = "w-full rounded-lg border border-gray-400 px-3 py-3";
const button = "w-full rounded-lg border border-black px-4 py-3 font-semibold disabled:opacity-40";

// 자주 나오는 오류는 우리말로 바꿔 보여줍니다.
const MESSAGES: Record<string, string> = {
  invalid_credentials: "이메일 또는 비밀번호가 맞지 않아요.",
  user_already_exists: "이미 가입한 이메일이에요. 로그인해 주세요.",
  weak_password: "비밀번호를 더 길게 만들어 주세요.",
  email_not_confirmed: "이메일 확인이 아직 안 됐어요.",
};

/** 로그인하기 전에는 어떤 주소로 들어와도 로그인 화면만 보여줍니다. */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  // undefined: 확인 중, null: 로그인 전
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setLoadError(error.message);
      setUser(data.session?.user ?? null);
    });

    // 로그인·로그아웃이 일어나면 화면을 바로 바꿉니다. (다른 탭에서 한 것 포함)
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") setUser(session?.user ?? null);
      if (event === "SIGNED_OUT") setUser(null);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const credentials = { email: String(form.get("email")), password: String(form.get("password")) };
    const signingUp = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "signup";

    setBusy(true);
    setFormError("");
    try {
      const { data, error } = signingUp
        ? await supabase.auth.signUp(credentials)
        : await supabase.auth.signInWithPassword(credentials);
      if (error) setFormError(MESSAGES[error.code ?? ""] ?? error.message);
      // Supabase에서 '이메일 확인'이 켜져 있으면 가입해도 바로 로그인되지 않습니다.
      else if (!data.session) setFormError("가입 확인 메일을 보냈어요. 메일을 확인한 뒤 로그인해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
      {user === undefined ? (
        <p>불러오는 중</p>
      ) : loadError ? (
        <>
          <p role="alert" className="text-red-700">
            불러오지 못했어요. ({loadError})
          </p>
          <button className={button} onClick={() => window.location.reload()}>
            다시 시도
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <h1 className="text-xl font-bold">Mealu</h1>
          <input className={input} type="email" name="email" required autoComplete="email" placeholder="이메일" aria-label="이메일" />
          <input className={input} type="password" name="password" required minLength={6} autoComplete="current-password" placeholder="비밀번호 (6자 이상)" aria-label="비밀번호" />
          {formError && (
            <p role="alert" className="text-red-700">
              {formError}
            </p>
          )}
          {/* 첫 번째 버튼이 Enter 키의 기본 동작입니다. */}
          <button className={`${button} bg-black text-white`} value="login" disabled={busy}>
            로그인
          </button>
          <button className={button} value="signup" disabled={busy}>
            회원가입
          </button>
        </form>
      )}
    </main>
  );
}
