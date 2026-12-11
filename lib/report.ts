// 주간 리포트 계산. 저장하지 않고 볼 때마다 기록에서 셉니다.
import { CAUTION_TAGS } from "./colors";
import { recordDay, weekOf } from "./day";
import { DAY_MS, SYMPTOM_TYPES, previousMeal, type Meal, type Symptom } from "./records";
import { supabase } from "./supabase";

export type Count = { label: string; value: number };
export type Linked = { label: string; total: number; linked: number };

/** 그 주의 기록. 증상과 식사를 이으려고 앞뒤 하루를 더 읽습니다. */
export async function fetchReport(monday: Date) {
  const at4 = (offset: number) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset, 4);
  const start = at4(0);
  const end = at4(7);
  const nextDayEnd = new Date(end.getTime() + DAY_MS).toISOString();

  const [meals, symptoms] = await Promise.all([
    supabase
      .from("meals")
      .select("id, eaten_at, tags, amount, name")
      .gte("eaten_at", new Date(start.getTime() - DAY_MS).toISOString())
      .lt("eaten_at", nextDayEnd),
    supabase
      .from("symptoms")
      .select("id, occurred_at, types")
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", nextDayEnd),
  ]);
  if (meals.error) throw meals.error;
  if (symptoms.error) throw symptoms.error;
  return buildReport(monday, meals.data, symptoms.data);
}

const TIME_SLOTS = [
  { label: "아침", hint: "4–11시", has: (h: number) => h >= 4 && h < 11 },
  { label: "낮", hint: "11–17시", has: (h: number) => h >= 11 && h < 17 },
  { label: "저녁", hint: "17–21시", has: (h: number) => h >= 17 && h < 21 },
  { label: "밤", hint: "21–4시", has: (h: number) => h >= 21 || h < 4 },
];

// 각 구간은 `under`분 미만입니다.
const ELAPSED_BINS = [
  { label: "30분 미만", under: 30 },
  { label: "30분~1시간", under: 60 },
  { label: "1~2시간", under: 120 },
  { label: "2시간 이상", under: Infinity },
];

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

export function buildReport(monday: Date, allMeals: Meal[], allSymptoms: Symptom[]) {
  const days = weekOf(monday).map((d) => d.getTime());
  const dayOf = (iso: string) => recordDay(new Date(iso)).getTime();
  const meals = allMeals.filter((m) => days.includes(dayOf(m.eaten_at)));
  const symptoms = allSymptoms.filter((s) => days.includes(dayOf(s.occurred_at)));

  // 증상이 하나라도 이어진 식사. 여러 증상이 이어져도 한 번만 셉니다.
  const linkedIds = new Set(allSymptoms.map((s) => previousMeal(allMeals, s.occurred_at)?.id));
  const linked = (list: Meal[]) => list.filter((m) => linkedIds.has(m.id)).length;
  const group = (label: string, list: Meal[]): Linked => ({ label, total: list.length, linked: linked(list) });

  // 증상마다 직전 식사 후 지난 분
  const elapsed = symptoms.flatMap((s) => {
    const meal = previousMeal(allMeals, s.occurred_at);
    return meal ? [(new Date(s.occurred_at).getTime() - new Date(meal.eaten_at).getTime()) / 60000] : [];
  });

  // 날마다 마지막 식사가 그날 새벽 4시에서 몇 분 지났는지
  const lastMeals = days.flatMap((day) => {
    const start = new Date(day).setHours(4);
    const times = meals.filter((m) => dayOf(m.eaten_at) === day).map((m) => new Date(m.eaten_at).getTime());
    return times.length ? [(Math.max(...times) - start) / 60000] : [];
  });
  const average = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

  const symptomTypes: Count[] = SYMPTOM_TYPES.map((type) => ({
    label: type,
    value: symptoms.filter((s) => s.types.includes(type)).length,
  }));
  symptomTypes.push({ label: "고르지 않음", value: symptoms.filter((s) => s.types.length === 0).length });

  const tags = [...new Set(meals.flatMap((m) => m.tags))];

  return {
    mealCount: meals.length,
    cautionCount: meals.filter((m) => m.tags.some((t) => CAUTION_TAGS.includes(t))).length,
    symptomCount: symptoms.length,
    symptomDays: new Set(symptoms.map((s) => dayOf(s.occurred_at))).size,
    mealDays: new Set(meals.map((m) => dayOf(m.eaten_at))).size,
    recordDays: new Set([...meals.map((m) => dayOf(m.eaten_at)), ...symptoms.map((s) => dayOf(s.occurred_at))]).size,
    byWeekday: days.map((day, i) => ({
      label: WEEKDAYS[i],
      value: symptoms.filter((s) => dayOf(s.occurred_at) === day).length,
    })),
    byType: symptomTypes.filter((t) => t.value > 0).sort((a, b) => b.value - a.value),
    byTime: TIME_SLOTS.map((slot) => ({
      label: slot.label,
      hint: slot.hint,
      value: symptoms.filter((s) => slot.has(new Date(s.occurred_at).getHours())).length,
    })),
    byFood: tags
      .map((tag) => group(tag, meals.filter((m) => m.tags.includes(tag))))
      .sort((a, b) => b.linked - a.linked || b.total - a.total),
    elapsedAverage: average(elapsed),
    elapsedCount: elapsed.length,
    within3Hours: elapsed.filter((m) => m <= 180).length,
    byElapsed: ELAPSED_BINS.map((bin, i) => ({
      label: bin.label,
      value: elapsed.filter((m) => m < bin.under && (i === 0 || m >= ELAPSED_BINS[i - 1].under)).length,
    })),
    byAmount: ["적게", "적당히", "많이"].map((amount) => group(amount, meals.filter((m) => m.amount === amount))),
    lastMealAverage: average(lastMeals),
  };
}

export type Report = ReturnType<typeof buildReport>;

/** 새벽 4시에서 지난 분 → "오후 8:40" */
export function clockText(minutesFrom4: number) {
  const date = new Date(2000, 0, 1, 4, Math.round(minutesFrom4));
  return date.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
}

/** 낱말 끝에 받침이 있으면 앞의 조사, 없으면 뒤의 조사 */
function josa(word: string, withFinal: string, without: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code % 28 !== 0 ? withFinal : without);
}

/** 가장 많이 기록된 항목. 같은 횟수가 여럿이면 모두 돌려줍니다. */
export function topOf(data: Count[]) {
  const value = Math.max(0, ...data.map((d) => d.value));
  return { value, labels: value ? data.filter((d) => d.value === value).map((d) => d.label) : [] };
}

/**
 * 이번 주의 발견 하나를 고릅니다. 위에 있는 조건일수록 먼저 보여줍니다.
 * 기록에 함께 나타난 것만 말하고 원인이라고 하지 않습니다. 기준 횟수와 시각은 임시로 정한 값입니다. (가정)
 */
export function insight(report: Report): { found: string; tip: string } | null {
  const food = report.byFood.find((f) => CAUTION_TAGS.includes(f.label) && f.linked >= 2);
  if (food) {
    return {
      found: `${josa(food.label, "을", "를")} 먹은 식사 ${food.total}번 중 ${food.linked}번 뒤에 증상이 기록됐어요.`,
      tip: `다음 주에는 ${josa(food.label, "을", "를")} 한두 번 줄여 보고, 기록이 어떻게 달라지는지 살펴보세요.`,
    };
  }

  const big = report.byAmount[2];
  if (big.linked >= 2) {
    return {
      found: `'많이' 먹은 식사 ${big.total}번 중 ${big.linked}번 뒤에 증상이 기록됐어요.`,
      tip: "다음 주에는 한 끼 양을 조금 덜고 천천히 드셔 보세요.",
    };
  }

  // 새벽 4시 + 17시간 = 밤 9시
  if (report.lastMealAverage !== null && report.lastMealAverage >= 17 * 60) {
    return {
      found: `마지막 식사가 평균 ${clockText(report.lastMealAverage)}이었어요.`,
      tip: "다음 주에는 잠들기 3시간 전에 식사를 마쳐 보세요.",
    };
  }

  if (report.within3Hours >= 2) {
    return {
      found: `증상 ${report.symptomCount}번 중 ${report.within3Hours}번이 식후 3시간 안에 기록됐어요.`,
      tip: "식사 후 3시간은 눕지 말고, 가볍게 걷거나 앉아서 쉬어 보세요.",
    };
  }

  return null;
}
