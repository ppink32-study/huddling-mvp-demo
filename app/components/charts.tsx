// 리포트에서 쓰는 작은 그래프. 숫자를 함께 적어서 색만으로 구분하지 않게 합니다.
import type { Count, Linked } from "@/lib/report";

/** 요일처럼 짧은 항목의 세로 막대. 축과 격자 없이 수치와 이름만 보여줍니다. */
export function Bars({ data, name }: { data: Count[]; name: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul aria-label={name} className="flex h-24 gap-2">
      {data.map((d) => (
        <li key={d.label} aria-label={`${d.label} ${d.value}회`} className="flex flex-1 flex-col items-center gap-1 text-xs">
          <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
            <span className="tabular-nums">{d.value}</span>
            {/* 위의 숫자가 들어갈 자리를 남기고 높이를 정합니다. */}
            <div
              className={`w-full max-w-6 rounded-t ${d.value ? "bg-symptom" : "bg-gray-200"}`}
              style={{ height: d.value ? `${(d.value / max) * 70}%` : "2px" }}
            />
          </div>
          <span className="text-gray-600">{d.label}</span>
        </li>
      ))}
    </ul>
  );
}

// 앞 구간부터 같은 색을 점점 진하게
const SHADES = {
  symptom: ["bg-symptom/25", "bg-symptom/50", "bg-symptom/75", "bg-symptom"],
  meal: ["bg-meal/30", "bg-meal/60", "bg-meal"],
};

/** 전체를 한 줄로 나눠 보여주는 막대. 아래에 항목별 횟수를 적습니다. */
export function StackedBar({
  data,
  name,
  tone,
  percent = false,
}: {
  data: Count[];
  name: string;
  tone: keyof typeof SHADES;
  percent?: boolean;
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {data.map((d, i) => d.value > 0 && <div key={d.label} className={SHADES[tone][i]} style={{ flexGrow: d.value }} />)}
      </div>
      <ul aria-label={name} className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-1">
            <span aria-hidden className={`size-2 rounded-full ${SHADES[tone][i]}`} />
            {d.label} {d.value}회{percent && total > 0 && ` (${Math.round((d.value / total) * 100)}%)`}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 항목별 횟수의 가로 막대 */
export function HBars({ data, name }: { data: Count[]; name: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul aria-label={name} className="flex flex-col gap-2">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2 text-sm">
          <span>{d.label}</span>
          <div className="h-2 rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-symptom" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="text-right tabular-nums">{d.value}회</span>
        </li>
      ))}
    </ul>
  );
}

/** 옅은 막대는 전체 식사 수, 진한 부분은 그중 증상이 이어진 식사 수 */
export function LinkedBars({ data, name }: { data: Linked[]; name: string }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  return (
    <ul aria-label={name} className="flex flex-col gap-2">
      {data.map((d) => (
        <li key={d.label} className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between gap-2">
            <span>{d.label}</span>
            <span className="tabular-nums text-gray-600">
              {d.total}회 중 {d.linked}회
            </span>
          </div>
          <div aria-hidden className="h-2 rounded-full bg-gray-100">
            <div className="h-full overflow-hidden rounded-full bg-gray-300" style={{ width: `${(d.total / max) * 100}%` }}>
              <div className="h-full bg-symptom" style={{ width: `${d.total ? (d.linked / d.total) * 100 : 0}%` }} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
