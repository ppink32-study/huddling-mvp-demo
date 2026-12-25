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

  const average = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

  const symptomTypes: Count[] = SYMPTOM_TYPES.map((type) => ({
    label: type,
    value: symptoms.filter((s) => s.types.includes(type)).length,
  }));
  symptomTypes.push({ label: "고르지 않음", value: symptoms.filter((s) => s.types.length === 0).length });

  const cautionMeals = meals.filter((m) => m.tags.some((t) => CAUTION_TAGS.includes(t)));

  return {
    mealCount: meals.length,
    symptomCount: symptoms.length,
    symptomDays: new Set(symptoms.map((s) => dayOf(s.occurred_at))).size,
    recordDays: new Set([...meals.map((m) => dayOf(m.eaten_at)), ...symptoms.map((s) => dayOf(s.occurred_at))]).size,
    byWeekday: days.map((day, i) => ({
      label: WEEKDAYS[i],
      value: symptoms.filter((s) => dayOf(s.occurred_at) === day).length,
    })),
    byType: symptomTypes.filter((t) => t.value > 0).sort((a, b) => b.value - a.value),
    byTime: TIME_SLOTS.map((slot) => ({
      label: slot.label,
      value: symptoms.filter((s) => slot.has(new Date(s.occurred_at).getHours())).length,
    })),
    // 주의 음식을 먹은 식사는 한 끼를 한 번만 셉니다.
    cautionCount: cautionMeals.length,
    cautionLinked: linked(cautionMeals),
    // 한 끼에 주의 음식 유형이 여러 개면 유형마다 셉니다.
    byFood: CAUTION_TAGS.map((tag) => group(tag, meals.filter((m) => m.tags.includes(tag))))
      .filter((f) => f.total > 0)
      .sort((a, b) => b.linked - a.linked || b.total - a.total),
    elapsedAverage: average(elapsed),
    elapsedCount: elapsed.length,
    byElapsed: ELAPSED_BINS.map((bin, i) => ({
      label: bin.label,
      value: elapsed.filter((m) => m < bin.under && (i === 0 || m >= ELAPSED_BINS[i - 1].under)).length,
    })),
  };
}

export type Report = ReturnType<typeof buildReport>;

/** 낱말 끝에 받침이 있으면 앞의 조사, 없으면 뒤의 조사 */
export function josa(word: string, withFinal: string, without: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code % 28 !== 0 ? withFinal : without);
}

/** 가장 많이 기록된 항목. 같은 횟수가 여럿이면 모두 돌려줍니다. */
export function topOf(data: Count[]) {
  const value = Math.max(0, ...data.map((d) => d.value));
  return { value, labels: value ? data.filter((d) => d.value === value).map((d) => d.label) : [] };
}

/**
 * 다음 주 실천 가이드를 하나만 고릅니다. 기록에 함께 나타난 것만 말하고 원인이라고 하지 않습니다.
 * 기록한 날 3일, 같은 패턴 2번이라는 기준은 임시로 정한 값입니다. (가정)
 */
export function guide(report: Report): { title: string; description: string } {
  if (report.recordDays < 3) {
    return {
      title: "식사와 증상 조금 더 기록하기",
      description: `이번 주 기록한 날은 ${report.recordDays}일이에요. ${3 - report.recordDays}일만 더 기록하면 식습관을 함께 살펴볼게요.`,
    };
  }

  // 증상이 더 많이 이어진 쪽. 같으면 기름진 음식이 먼저입니다.
  const food = ["기름진 음식", "매운 음식"]
    .flatMap((label) => report.byFood.filter((f) => f.label === label && f.linked >= 2))
    .sort((a, b) => b.linked - a.linked)[0];
  if (food) {
    const meals = food.linked === food.total ? `${food.total}끼 모두` : `${food.total}끼 중 ${food.linked}끼`;
    const fact = `이번 주 ${josa(food.label, "을", "를")} 먹은 ${meals} 이후에 증상이 기록됐어요.`;
    return food.label === "기름진 음식"
      ? { title: "기름진 음식 줄여보기", description: `${fact} 다음 주에는 섭취 횟수를 줄이고 증상 기록의 변화를 살펴보세요.` }
      : { title: "덜 자극적인 음식 선택하기", description: `${fact} 다음 주에는 덜 자극적인 음식을 골라 보고 증상 기록의 변화를 살펴보세요.` };
  }

  const top = topOf(report.byTime);
  if (top.value >= 2 && top.labels.length === 1 && top.labels[0] === "저녁") {
    return {
      title: "저녁 식습관 살펴보기",
      description: `이번 주 증상 ${report.symptomCount}회 중 ${top.value}회가 저녁에 기록됐어요. 다음 주에는 저녁에 먹은 음식과 양, 시간을 함께 살펴보세요.`,
    };
  }

  return {
    title: "식사와 증상 계속 기록하기",
    description: "눈에 띄게 반복된 패턴은 없었어요. 다음 주에도 식사와 불편했던 때를 남겨 보세요.",
  };
}
