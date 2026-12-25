// 식사·증상 기록에서 함께 쓰는 것들. 선택지는 DB 규칙(supabase/migrations)과 같아야 합니다.

export const FOOD_TAGS = [
  "일반식", "채소류", "단백질류", "곡류", "과일류", "죽·부드러운 음식",
  "매운 음식", "기름진 음식", "카페인", "탄산음료", "주류", "초콜릿", "산도가 높은 음식", "기타",
];
export const AMOUNTS = ["적게", "적당히", "많이"];
export const SYMPTOM_TYPES = ["속쓰림", "신물 올라옴", "더부룩함", "목 이물감", "트림", "기타"];

export type Meal = { id: string; eaten_at: string; tags: string[]; amount: string; name: string | null };
export type Symptom = { id: string; occurred_at: string; types: string[]; level?: number | null };

/** 속 상태 4단계. 저장하는 값은 순서대로 1~4입니다. */
export const LEVELS = ["편안", "보통", "불편", "심각"].map((label, i) => ({
  label,
  face: `/characters/${["green", "yellow", "orange", "red"][i]}.svg`,
}));

/** DB에 level 칸을 아직 만들지 않았을 때의 오류 */
export const noLevelColumn = (error: { code?: string }) => error.code === "PGRST204";
export type Memo = { id: string; noted_at: string; content: string };

/** 아침·점심·저녁·간식은 저장하지 않고 먹은 시각으로 정합니다. */
export function mealKind(eatenAt: string) {
  const hour = new Date(eatenAt).getHours();
  if (hour >= 4 && hour < 11) return "아침 식사";
  if (hour >= 11 && hour < 16) return "점심 식사";
  if (hour >= 17 && hour < 21) return "저녁 식사";
  return "간식";
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/** 발생 시각 직전 24시간 안의 가장 최근 식사 */
export function previousMeal(meals: Meal[], occurredAt: string): Meal | null {
  const at = new Date(occurredAt).getTime();
  let found: Meal | null = null;
  for (const meal of meals) {
    const eaten = new Date(meal.eaten_at).getTime();
    if (eaten <= at && at - eaten <= DAY_MS && (!found || eaten > new Date(found.eaten_at).getTime())) {
      found = meal;
    }
  }
  return found;
}

/** "3시간 20분" 같은 지난 시간 */
export function elapsedText(from: string, to: string) {
  const minutes = Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 60000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export const timeText = (iso: string) =>
  new Date(iso).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });

/** 날짜·시각 입력칸에 넣는 형식 (현지 시각) */
export function toInputValue(date: Date) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** 고른 기록일에 새로 적을 때의 기본 시각: 그날의 지금 시각 */
export function defaultTimeOn(day: Date, now = new Date()) {
  // 새벽 4시 전은 달력으로는 다음 날입니다.
  const date = new Date(day.getFullYear(), day.getMonth(), day.getDate() + (now.getHours() < 4 ? 1 : 0), now.getHours(), now.getMinutes());
  return toInputValue(date > now ? now : date);
}

/** 입력칸의 값이 쓸 수 있는 시각인지 확인합니다. 문제가 있으면 안내 문구를 돌려줍니다. */
export function checkTime(value: string): { iso: string } | { problem: string } {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return { problem: "시각을 입력해 주세요." };
  if (date.getTime() > Date.now() + 60000) return { problem: "미래 시각은 저장할 수 없어요." };
  return { iso: date.toISOString() };
}

/** 이 식사부터 센 타이머가 아직 끝나지 않는지 */
export const stillCounting = (eatenAt: string, minutes: number) =>
  new Date(eatenAt).getTime() + minutes * 60000 > Date.now();
