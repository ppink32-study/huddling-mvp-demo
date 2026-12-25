// 리포트에서 쓰는 작은 그래프. 숫자를 함께 적어서 색만으로 구분하지 않게 합니다.
import type { Count } from "@/lib/report";

// 색의 뜻: 증상은 빨강, 식사는 파랑, 주의 음식은 주황, 기록한 날은 에메랄드

/** 요일별 캡슐 막대. 가장 많은 날만 색을 칠합니다. */
export function WeekBars({ data, name }: { data: Count[]; name: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul aria-label={name} className="flex h-44 items-end justify-between">
      {data.map((d) => {
        const top = d.value === max && d.value > 0;
        return (
          <li key={d.label} aria-label={d.value ? `${d.label}요일 ${d.value}회` : `${d.label}요일 증상 기록 없음`} className="flex h-full w-9 flex-col items-center justify-end gap-2">
            <span aria-hidden className={`text-t3 font-bold tabular-nums ${top ? "text-accent-strong" : "text-gray-500"}`}>
              {d.value || ""}
            </span>
            <span
              aria-hidden
              className={`w-5 rounded-full ${top ? "bg-accent" : "bg-gray-300"}`}
              style={{ height: d.value ? `${(d.value / max) * 70}%` : "1.25rem" }}
            />
            <span aria-hidden className={`text-t3 ${top ? "font-bold" : "text-gray-500"}`}>
              {d.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** 항목별 횟수의 가로 막대. 가장 많은 항목을 가득 채우고 색으로 강조합니다. */
export function HBars({ data, name }: { data: Count[]; name: string }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <ul aria-label={name} className="flex flex-col gap-3">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2 text-t4">
          <span className="text-gray-600">{d.label}</span>
          <span aria-hidden className="h-2 overflow-hidden rounded-full bg-gray-200/70">
            <span className={`block h-full rounded-full ${d.value === max ? "bg-accent" : "bg-gray-500/45"}`} style={{ width: `${max ? (d.value / max) * 100 : 0}%` }} />
          </span>
          <span className="text-right tabular-nums">
            <strong>{d.value}</strong>
            <span className="text-t3 text-gray-500">회</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
