"use client";

import { RiArrowLeftSFill, RiArrowRightSFill } from "@remixicon/react";
import { useEffect, useRef, useState } from "react";
import { recordDay, weekOf } from "@/lib/day";
import { track } from "@/lib/events";
import { elapsedText } from "@/lib/records";
import { fetchReport, guide, topOf, type Report } from "@/lib/report";
import { sampleReport } from "@/lib/sample";
import { HBars, WeekBars } from "../components/charts";
import { secondaryButton } from "../components/form";
import { ClockIcon, DiscomfortIcon, SymptomIcon, TimerIcon } from "../components/icons";

const addDays = (day: Date, n: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);
const dateText = (day: Date) => `${day.getMonth() + 1}월 ${day.getDate()}일`;
// 식사와 같은 시각에 남긴 증상은 0분이 아니라 "1분 미만"으로 적습니다.
const minutesText = (minutes: number) =>
  minutes < 1 ? "1분 미만" : elapsedText(new Date(0).toISOString(), new Date(minutes * 60000).toISOString());

// 흰 바탕 위의 연회색 구역
const card = "rounded-3xl bg-gray-50 p-5";
const nothing = (text: string) => <p className="text-t4 text-gray-600">{text}</p>;

/** 작은 제목 아래에 핵심 문장(message)을 붙인 한 구역 */
function Section({ title, message, children }: { title: string; message?: string; children?: React.ReactNode }) {
  return (
    <section aria-label={title} className={`flex flex-col gap-4 ${card}`}>
      <div className="flex flex-col gap-1">
        <h2 className="text-t4 font-bold text-gray-500">{title}</h2>
        {message && <p className="text-t6 font-bold break-keep">{message}</p>}
      </div>
      {children}
    </section>
  );
}

/** 증상 분석의 작은 칸 */
function Fact({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
      <span aria-hidden className={`flex size-9 items-center justify-center rounded-full ${color}`}>
        {icon}
      </span>
      <div className="flex flex-col gap-0.5">
        <p className="text-t3 text-gray-600 break-keep">{label}</p>
        <p className="text-t6 font-bold tabular-nums break-keep">{value}</p>
      </div>
    </div>
  );
}

/** 주간 요약의 칸. main은 검정으로 강조합니다. */
function Stat({ label, value, unit, icon, color, main = false }: { label: string; value: React.ReactNode; unit?: string; icon: React.ReactNode; color: string; main?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${main ? "bg-brand text-white" : "bg-gray-50"}`}>
      <span aria-hidden className={`flex size-9 items-center justify-center rounded-full ${color} ${main ? "bg-white/15" : "bg-white"}`}>
        {icon}
      </span>
      <div className="flex flex-col gap-0.5">
        <p className={`text-t4 ${main ? "text-white/70" : "text-gray-600"}`}>{label}</p>
        <p className="text-t9 font-bold tabular-nums">
          {value}
          {unit && <span className={`pl-1 text-t4 font-normal ${main ? "text-white/70" : "text-gray-500"}`}>{unit}</span>}
        </p>
      </div>
    </div>
  );
}

function Content({ report }: { report: Report }) {
  if (report.mealCount === 0 && report.symptomCount === 0) {
    return (
      <div className="rounded-3xl bg-gray-50 px-5 py-8 text-center">
        <p className="font-bold">이 주에는 기록이 없어요</p>
        <p className="text-t4 text-gray-600">식사나 증상을 기록하면 여기에서 모아 볼 수 있어요.</p>
      </div>
    );
  }

  // 횟수가 같으면 모두 보여주고 하나를 고르지 않습니다.
  const time = topOf(report.byTime).labels;
  const byType = report.byType.filter((t) => t.label !== "고르지 않음");
  const types = topOf(byType).labels;

  const { cautionCount: total, cautionLinked: linked } = report;
  const foodMessage =
    total === 0
      ? "이 주에는 주의 음식 기록이 없어요."
      : linked === 0
        ? `주의 음식을 먹은 ${total}끼 뒤에는 기록된 증상이 없어요.`
        : linked === total
          ? `주의 음식을 먹은 ${total === 1 ? "1끼에" : `${total}끼 모두`} 증상이 이어졌어요.`
          : `주의 음식을 먹은 ${total}끼 중 ${linked}끼에 증상이 이어졌어요.`;

  const next = guide(report);

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="주간 요약" className="flex flex-col gap-3">
        <h2 className="sr-only">주간 요약</h2>
        <div className="grid grid-cols-2 gap-3">
          <Stat main label="증상 기록 횟수" value={report.symptomCount} unit="회" icon={<SymptomIcon />} color="text-symptom" />
          <Stat label="주요 증상 시간대" value={time.length ? time.join("·") : "-"} icon={<ClockIcon />} color="text-meal" />
        </div>
        <div className={`flex flex-col gap-2 ${card}`}>
          <h3 className="text-t4 font-bold text-gray-500">요일별 증상 기록</h3>
          <WeekBars name="요일별 증상 기록" data={report.byWeekday} />
        </div>
      </section>

      <Section title="증상 분석" message={report.symptomCount === 0 ? "이 주에 기록한 증상이 없어요." : undefined}>
        {report.symptomCount > 0 && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Fact label="가장 많이 기록한 증상" value={types.length ? types.join(", ") : "-"} icon={<DiscomfortIcon />} color="bg-red-50 text-symptom" />
              <Fact
                label="평균 증상 발생 시간"
                value={report.elapsedAverage === null ? "-" : minutesText(Math.round(report.elapsedAverage))}
                icon={<TimerIcon />}
                color="bg-violet-100 text-violet-400"
              />
            </div>
            {report.elapsedAverage === null && nothing("식사와 이어지는 증상이 더 기록되면 식후 시간을 알려 드려요.")}
            {byType.length === 0 ? (
              nothing("증상 종류를 고르면 더 알려 드릴 수 있어요.")
            ) : (
              <div className="flex flex-col gap-3">
                <h3 className="text-t5 font-bold">증상별 기록 횟수</h3>
                <HBars name="증상별 기록 횟수" data={byType} />
              </div>
            )}
          </>
        )}
      </Section>

      <Section title="음식별 증상 기록" message={foodMessage}>
        {total > 0 && (
          <>
            <div>
              <p aria-hidden className="flex justify-between gap-4 text-t3 text-gray-500">
                <span>음식 유형</span>
                <span>증상 기록 / 섭취</span>
              </p>
              <ul aria-label="음식 유형별 증상 기록 끼니 수와 섭취 끼니 수" className="flex flex-col divide-y divide-gray-200">
                {report.byFood.map((f) => (
                  <li key={f.label} className="flex items-center justify-between gap-4 py-3 text-t5">
                    <span>{f.label}</span>
                    <span className="shrink-0 tabular-nums">
                      <strong className="text-t6">{f.linked}</strong>
                      <span className="text-t4 text-gray-500"> / {f.total}끼</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-t3 text-gray-500">음식 섭취 후 증상이 기록된 식사를 집계했어요.</p>
          </>
        )}
      </Section>

      <section aria-label="다음 주 실천 가이드" className="flex flex-col gap-3 rounded-3xl bg-brand p-5 text-white">
        <div className="flex items-center gap-3">
          {/* 장식용 캐릭터 */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 작은 SVG라 그대로 씁니다. */}
          <img src="/characters/green.svg" alt="" width={48} height={48} className="size-12 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <h2 className="text-t4 font-bold text-accent">다음 주 실천 가이드</h2>
            <p className="text-t6 font-bold break-keep">{next.title}</p>
          </div>
        </div>
        <p className="text-t4 text-white/80 break-keep">{next.description}</p>
        {report.symptomDays >= 4 && (
          <p className="rounded-2xl bg-white/10 px-4 py-3 text-t3 break-keep">불편한 날이 여러 번 있었어요. 진료를 받을 때 이 리포트를 보여 주세요.</p>
        )}
      </section>

      <p className="px-2 pb-2 text-t2 text-gray-500">개인 기록을 기반으로 제공되는 정보이며, 의료적 진단 및 치료를 대신하지 않아요.</p>
    </div>
  );
}

export default function ReportPage() {
  const [thisMonday] = useState(() => weekOf(recordDay(new Date()))[0]);
  const [monday, setMonday] = useState(thisMonday);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: number; report?: Report; error?: string; sample?: boolean } | null>(null);
  const key = monday.getTime();
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    track("report_open");
  }, []);

  // 화면에 돌아올 때마다 다시 읽어서, 고치거나 지운 기록이 반영됩니다.
  useEffect(() => {
    let active = true;
    // 개발 중에만: ?sample=1 이면 저장하지 않는 가짜 기록을 보여줍니다.
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("sample") === "1") {
      Promise.resolve().then(() => {
        if (!active) return;
        const monday = new Date(key);
        setResult({
          key,
          report: sampleReport(monday),
          sample: true,
        });
      });
      return () => {
        active = false;
      };
    }
    fetchReport(new Date(key)).then(
      (report) => active && setResult({ key, report }),
      (e) => active && setResult({ key, error: e.message }),
    );
    return () => {
      active = false;
    };
  }, [key, attempt]);

  const current = result?.key === key ? result : null;
  const isThisWeek = key === thisMonday.getTime();
  const arrow = "flex size-11 items-center justify-center disabled:opacity-30";

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-3 px-4 pb-4 pt-4">
      <h1 className="text-t8 font-bold">리포트</h1>
      <header className="flex items-center justify-center gap-1">
        <button className={arrow} aria-label="이전 주" onClick={() => setMonday(addDays(monday, -7))}>
          <RiArrowLeftSFill aria-hidden className="size-6" />
        </button>
        <p className="text-t6 font-bold">
          {dateText(monday)} – {dateText(addDays(monday, 6))}
        </p>
        <button className={arrow} aria-label="다음 주" disabled={isThisWeek} onClick={() => setMonday(addDays(monday, 7))}>
          <RiArrowRightSFill aria-hidden className="size-6" />
        </button>
      </header>

      {current?.sample && (
        <p role="status" className="mt-1 rounded-xl bg-gray-900 px-4 py-2 text-center text-t4 font-medium text-white">
          예시 데이터예요. 실제 기록이 아니에요.
        </p>
      )}

      {!current ? (
        <p>불러오는 중</p>
      ) : !current.report ? (
        <>
          <p role="alert" className="text-red-700">
            리포트를 불러오지 못했어요. ({current.error})
          </p>
          <button className={secondaryButton} onClick={() => setAttempt((n) => n + 1)}>
            다시 시도
          </button>
        </>
      ) : (
        <Content key={key} report={current.report} />
      )}
    </main>
  );
}
