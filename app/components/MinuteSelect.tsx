// 30분~5시간, 10분 단위
const MINUTE_OPTIONS = Array.from({ length: 28 }, (_, i) => 30 + i * 10);

export default function MinuteSelect({
  label = "시간",
  value,
  onChange,
}: {
  label?: string;
  value: number;
  onChange: (minutes: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      {label}
      <select
        className="rounded-lg border border-gray-400 bg-white px-3 py-2"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {MINUTE_OPTIONS.map((minutes) => (
          <option key={minutes} value={minutes}>
            {minutes}분
          </option>
        ))}
      </select>
    </label>
  );
}
