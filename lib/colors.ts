// 캘린더 날짜 색. 색은 저장하지 않고 그날 기록 전체로 볼 때마다 계산합니다.
import { recordDay } from "./day";

// 주의 음식 (docs/04_prd.md)
export const CAUTION_TAGS = ["매운 음식", "기름진 음식", "카페인", "탄산음료", "주류", "초콜릿", "산도가 높은 음식"];

export const COLORS = {
  red: { name: "빨강", meaning: "주의 음식 + 증상", className: "bg-red-500" },
  orange: { name: "주황", meaning: "증상", className: "bg-orange-400" },
  yellow: { name: "노랑", meaning: "주의 음식", className: "bg-yellow-400" },
  green: { name: "초록", meaning: "식사 기록", className: "bg-green-500" },
  gray: { name: "회색", meaning: "기록 없음", className: "bg-gray-300" },
};

export type Color = keyof typeof COLORS;

export function dayColor(
  day: Date,
  meals: { eaten_at: string; tags: string[] }[],
  symptoms: { occurred_at: string }[],
): Color {
  const onDay = (iso: string) => recordDay(new Date(iso)).getTime() === day.getTime();
  const dayMeals = meals.filter((meal) => onDay(meal.eaten_at));
  const caution = dayMeals.some((meal) => meal.tags.some((tag) => CAUTION_TAGS.includes(tag)));
  const symptom = symptoms.some((s) => onDay(s.occurred_at));
  if (symptom) return caution ? "red" : "orange";
  if (caution) return "yellow";
  return dayMeals.length ? "green" : "gray";
}
