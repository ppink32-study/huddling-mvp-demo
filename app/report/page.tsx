"use client";

import { useEffect, useRef, useState } from "react";
import { recordDay, weekOf } from "@/lib/day";
import { track } from "@/lib/events";
import { elapsedText } from "@/lib/records";
import { clockText, fetchReport, insight, topOf, type Report } from "@/lib/report";
import { Bars, HBars, LinkedBars, StackedBar } from "../components/charts";
import Dialog from "../components/Dialog";
import { secondaryButton } from "../components/form";
import { CloseIcon } from "../components/icons";

const addDays = (day: Date, n: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);
const dateText = (day: Date) => `${day.getMonth() + 1}월 ${day.getDate()}일`;
const minutesText = (minutes: number) => elapsedText(new Date(0).toISOString(), new Date(minutes * 60000).toISOString());

const card = "rounded-xl bg-white p-4";
const nothing = (text: string) => <p className="text-sm text-gray-600">{text}</p>;

function Section({ title, onMore, children }: { title: string; onMore?: () => void; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 border-t border-gray-200 pt-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        {onMore && (
          <button aria-label={`${title} 자세히 보기`} className="-my-3 min-h-11 pl-3 text-sm text-gray-600" onClick={onMore}>
            자세히 ›
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** '가장 많이 기록된 것' 한 칸 */
function Top({ title, data }: { title: string; data: Report["byType"] }) {
  const { labels, value } = topOf(data);
  return (
    <div>
      <p className="text-xs text-gray-600">{title}</p>
      <p className="font-semibold">{labels.length ? labels.join(", ") : "고른 항목 없음"}</p>
      {value > 0 && (
        <p className="text-xs text-gray-600">{labels.length > 1 ? `공동 최다 · 각 ${value}회` : `${value}회`}</p>
      )}
    </div>
  );
}

function Summary({ report }: { report: Report }) {
  const metrics = [
    ["식사 기록", report.mealCount],
    ["주의 음식", report.cautionCount],
    ["증상 기록", report.symptomCount],
  ] as const;
  return (
    <section aria-label="주간 요약" className={`flex flex-col gap-3 ${card}`}>
      <h2 className="sr-only">주간 요약</h2>
      <dl className="grid grid-cols-3 text-center">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-gray-600">{label}</dt>
            <dd className="text-2xl font-bold">
              {value}
              <span className="text-sm font-normal">회</span>
            </dd>
          </div>
        ))}
      </dl>
      {report.symptomCount > 0 && (
        <div className="flex flex-col gap-2 border-t border-gray-200 pt-3">
          <h3 className="text-xs text-gray-600">요일별 증상 기록</h3>
          <Bars name="요일별 증상 기록" data={report.byWeekday} />
        </div>
      )}
      <p className="text-sm text-gray-600">
        {report.symptomCount > 0 ? `증상을 기록한 날 ${report.symptomDays}일` : "이 주에 기록한 증상이 없어요"} · 식사를
        기록한 날 {report.mealDays}일
      </p>
    </section>
  );
}

function Content({ report }: { report: Report }) {
  const [detail, setDetail] = useState<"symptom" | "food" | null>(null);
  const enough = report.recordDays >= 3;
  const found = insight(report);

  if (report.mealCount === 0 && report.symptomCount === 0) {
    return (
      <div className={card}>
        <p className="font-semibold">이 주에는 기록이 없어요</p>
        <p className="text-sm text-gray-600">식사나 증상을 기록하면 여기에서 모아 볼 수 있어요.</p>
      </div>
    );
  }

  const types = report.byType.filter((t) => t.label !== "고르지 않음");
  const times = report.byTime.map((t) => ({ label: `${t.label} (${t.hint})`, value: t.value }));

  return (
    <>
      <Summary report={report} />

      <Section title="증상 패턴" onMore={report.symptomCount > 0 ? () => setDetail("symptom") : undefined}>
        {report.symptomCount === 0 ? (
          nothing("이 주에 기록한 증상이 없어요.")
        ) : (
          <>
            <div className={`grid grid-cols-2 gap-3 ${card}`}>
              <Top title="많이 기록한 증상" data={types} />
              <Top title="많이 기록한 시간대" data={times} />
            </div>
            {report.elapsedAverage === null ? (
              nothing("식사와 이어지는 증상이 없어요.")
            ) : (
              <>
                <p className="flex justify-between text-sm">
                  <span>식사 후 증상까지 평균</span>
                  <span className="font-semibold">{minutesText(Math.round(report.elapsedAverage))}</span>
                </p>
                <StackedBar name="식사 후 지난 시간별 증상" tone="symptom" data={report.byElapsed} />
              </>
            )}
          </>
        )}
      </Section>

      <Section title="음식과 증상" onMore={report.byFood.length > 3 ? () => setDetail("food") : undefined}>
        {report.mealCount === 0 ? (
          nothing("이 주에 기록한 식사가 없어요.")
        ) : (
          <>
            <p className="text-xs text-gray-600">먹은 횟수 중 뒤에 증상이 기록된 횟수예요. 원인이라는 뜻은 아니에요.</p>
            <LinkedBars name="음식 유형별 식사" data={report.byFood.slice(0, 3)} />
          </>
        )}
      </Section>

      <Section title="식사량 패턴">
        {report.mealCount === 0 ? (
          nothing("이 주에 기록한 식사가 없어요.")
        ) : (
          <>
            <StackedBar
              name="식사량 분포"
              tone="meal"
              percent
              data={report.byAmount.map((a) => ({ label: a.label, value: a.total }))}
            />
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs text-gray-600">
                  <th scope="col" className="py-1 text-left font-normal">
                    식사량
                  </th>
                  <th scope="col" className="py-1 text-right font-normal">
                    증상이 이어진 식사
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {report.byAmount.map((a) => (
                  <tr key={a.label}>
                    <th scope="row" className="py-1 text-left font-normal">
                      {a.label}
                    </th>
                    <td className="py-1 text-right">{a.total ? `${a.total}회 중 ${a.linked}회` : "기록 없음"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {report.lastMealAverage !== null && (
              <p className="flex justify-between text-sm">
                <span>평균 마지막 식사 시각</span>
                <span className="font-semibold">{clockText(report.lastMealAverage)}</span>
              </p>
            )}
          </>
        )}
      </Section>

      <Section title="이번 주 발견한 식습관">
        {!enough ? (
          <div role="status">
            <p className="font-semibold">데이터가 부족해요</p>
            {nothing(`기록한 날이 ${report.recordDays}일이에요. ${3 - report.recordDays}일만 더 기록하면 알려 드릴게요.`)}
          </div>
        ) : found ? (
          <p className="text-sm">
            {found.found} <strong>{found.tip}</strong>
          </p>
        ) : (
          <p className="text-sm">눈에 띄게 반복된 패턴은 없었어요. 다음 주에도 식사와 불편했던 때를 남겨 보세요.</p>
        )}
        {report.symptomDays >= 4 && (
          <p className="text-sm">불편한 날이 여러 번 있었어요. 진료를 받을 때 이 리포트를 보여 주세요.</p>
        )}
        <p className="text-xs text-gray-600">기록을 세어 알려 드리는 것으로, 진단·치료를 대신하지 않아요.</p>
      </Section>

      {detail && (
        <Dialog
          label="자세히 보기"
          onClose={() => setDetail(null)}
          // 화면 아래에서 올라오는 창
          className="mx-auto mb-0 mt-auto max-h-[80dvh] w-full max-w-sm rounded-t-2xl bg-white p-0"
        >
          <div className="flex flex-col gap-3 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{detail === "symptom" ? "증상 패턴" : "음식과 증상"}</h2>
              <button aria-label="닫기" className="-m-3 flex size-11 items-center justify-center" onClick={() => setDetail(null)}>
                <CloseIcon />
              </button>
            </div>
            {detail === "symptom" ? (
              <>
                <h3 className="text-sm font-semibold">증상 종류</h3>
                <p className="text-xs text-gray-600">한 번에 여러 개를 고르면 각각 세어요.</p>
                <HBars name="증상 종류" data={report.byType} />
                <h3 className="mt-3 text-sm font-semibold">시간대</h3>
                <HBars name="증상 발생 시간대" data={times} />
              </>
            ) : (
              <>
                <p className="text-xs text-gray-600">먹은 횟수 중 뒤에 증상이 기록된 횟수예요.</p>
                <LinkedBars name="전체 음식 유형" data={report.byFood} />
              </>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}

export default function ReportPage() {
  const [thisMonday] = useState(() => weekOf(recordDay(new Date()))[0]);
  const [monday, setMonday] = useState(thisMonday);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: number; report?: Report; error?: string } | null>(null);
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
  const arrow = "size-11 text-2xl disabled:opacity-30";

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-6 p-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">주간 리포트</h1>
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            {dateText(monday)} – {dateText(addDays(monday, 6))}
          </p>
          <div className="flex">
            <button className={arrow} aria-label="이전 주" onClick={() => setMonday(addDays(monday, -7))}>
              ‹
            </button>
            <button
              className={arrow}
              aria-label="다음 주"
              disabled={isThisWeek}
              onClick={() => setMonday(addDays(monday, 7))}
            >
              ›
            </button>
          </div>
        </div>
      </header>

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
