// 이용 지표. 음식·증상 내용은 보내지 않습니다.
import { useEffect, useRef } from "react";
import { supabase } from "./supabase";

export function track(kind: string, durationMs?: number) {
  // 지표를 못 남겨도 기록하는 데는 지장이 없어야 해서 결과를 기다리지 않습니다.
  supabase
    .from("events")
    .insert({ kind, duration_ms: durationMs ?? null })
    .then(({ error }) => error && console.warn("지표 저장 실패:", error.message));
}

/** 기록 화면을 연 것을 남기고, 저장했을 때 부를 함수를 돌려줍니다. */
export function useRecordMetrics(screen: "meal" | "symptom") {
  const openedAt = useRef(0);

  useEffect(() => {
    if (openedAt.current) return;
    openedAt.current = Date.now();
    track(`${screen}_open`);
  }, [screen]);

  return () => track(`${screen}_save`, Date.now() - openedAt.current);
}
