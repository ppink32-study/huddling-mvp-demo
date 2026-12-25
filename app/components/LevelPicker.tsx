// 속 상태 4단계를 캐릭터 얼굴로 고릅니다. 고른 얼굴에 테두리가 생기고, 다시 누르면 풀립니다.
import { LEVELS } from "@/lib/records";

export default function LevelPicker({ value, onChange }: { value: number | null; onChange: (level: number | null) => void }) {
  return (
    <div className="relative grid grid-cols-4">
      {/* 동그라미를 잇는 선 */}
      <span aria-hidden className="absolute inset-x-[12.5%] top-5 h-px bg-gray-200" />
      {LEVELS.map(({ label, face }, i) => {
        const level = i + 1;
        const on = value === level;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            className="relative flex flex-col items-center gap-2"
            onClick={() => onChange(on ? null : level)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={face} alt="" className={`size-10 rounded-full border-2 ${on ? "border-gray-900" : "border-transparent"}`} />
            <span className={`text-t4 font-normal ${on ? "font-bold text-gray-900" : "text-gray-500"}`}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
