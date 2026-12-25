// 디자인을 확인하기 위한 가짜 기록입니다. 저장하지 않으며, 개발 중에 /report?sample=1 로만 보입니다.
import type { Meal, Symptom } from "./records";
import { buildReport } from "./report";

type Row = {
  day: number; // 0 = 월요일
  hour: number;
  tags: string[];
  amount: "적게" | "적당히" | "많이";
  symptom?: { after: number; types: string[] }; // 식사 후 몇 분 뒤
};

const WEEK: Row[] = [
  { day: 0, hour: 8, tags: ["곡류"], amount: "적게" },
  { day: 0, hour: 12, tags: ["일반식"], amount: "적당히" },
  { day: 0, hour: 19, tags: ["매운 음식"], amount: "많이", symptom: { after: 45, types: ["속쓰림"] } },
  { day: 1, hour: 9, tags: ["카페인"], amount: "적게", symptom: { after: 20, types: ["신물 올라옴"] } },
  { day: 1, hour: 13, tags: ["단백질류"], amount: "적당히" },
  { day: 1, hour: 20, tags: ["기름진 음식"], amount: "많이", symptom: { after: 80, types: ["속쓰림", "더부룩함"] } },
  { day: 2, hour: 12, tags: ["일반식"], amount: "적당히" },
  { day: 2, hour: 22, tags: ["기름진 음식"], amount: "많이", symptom: { after: 50, types: ["속쓰림"] } },
  { day: 3, hour: 8, tags: ["과일류"], amount: "적게" },
  { day: 3, hour: 18, tags: ["죽·부드러운 음식"], amount: "적당히" },
  { day: 4, hour: 12, tags: ["매운 음식"], amount: "적당히", symptom: { after: 25, types: ["속쓰림"] } },
  { day: 4, hour: 15, tags: ["카페인"], amount: "적게", symptom: { after: 150, types: ["트림"] } },
  { day: 4, hour: 19, tags: ["기름진 음식"], amount: "많이", symptom: { after: 100, types: ["더부룩함"] } },
];

export function sampleReport(monday: Date) {
  const at = (day: number, minutes: number) =>
    new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + day, 0, minutes).toISOString();
  const meals: Meal[] = WEEK.map((r, i) => ({ id: `s${i}`, eaten_at: at(r.day, r.hour * 60), tags: r.tags, amount: r.amount, name: null }));
  const symptoms: Symptom[] = WEEK.flatMap((r, i) =>
    r.symptom ? [{ id: `s${i}`, occurred_at: at(r.day, r.hour * 60 + r.symptom.after), types: r.symptom.types }] : [],
  );
  return buildReport(monday, meals, symptoms);
}
