"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useUser } from "./AuthGate";

const MarkConsentedContext = createContext<() => void>(() => {});

/** 동의를 저장한 뒤 부르면 홈으로 넘어갑니다. */
export function useMarkConsented() {
  return useContext(MarkConsentedContext);
}

type Result = { userId: string; consented?: boolean; error?: string };

/** 접속할 때마다 동의 여부를 확인합니다. 동의 전에는 /consent 만 볼 수 있습니다. */
export default function ConsentGate({ children }: { children: React.ReactNode }) {
  const userId = useUser().id;
  const pathname = usePathname();
  const router = useRouter();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from("profiles")
      .select("consented_at")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        setResult(error ? { userId, error: error.message } : { userId, consented: data !== null });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // 다른 계정의 확인 결과는 쓰지 않습니다.
  const current = result?.userId === userId ? result : null;
  const consented = current?.consented;
  const onConsentPage = pathname === "/consent";
  const redirectTo = consented === false && !onConsentPage ? "/consent" : consented && onConsentPage ? "/" : null;

  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  if (current?.error) {
    return (
      <main className="mx-auto flex max-w-sm flex-col gap-4 p-6">
        <p role="alert" className="text-red-700">
          불러오지 못했어요. ({current.error})
        </p>
        <button className="w-full rounded-lg border border-black px-4 py-3 font-semibold" onClick={() => window.location.reload()}>
          다시 시도
        </button>
      </main>
    );
  }

  if (consented === undefined || redirectTo) {
    return <p className="mx-auto max-w-sm p-6">불러오는 중</p>;
  }

  return (
    <MarkConsentedContext.Provider value={() => setResult({ userId, consented: true })}>
      {children}
    </MarkConsentedContext.Provider>
  );
}
