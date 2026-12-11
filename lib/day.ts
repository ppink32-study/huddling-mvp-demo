// 기록일은 새벽 4시에 바뀝니다. (새벽 3시는 아직 '어제')
export function recordDay(now: Date): Date {
  const day = new Date(now);
  day.setHours(day.getHours() - 4);
  day.setHours(0, 0, 0, 0);
  return day;
}

/** 그날이 속한 주의 월요일부터 일요일까지 */
export function weekOf(day: Date): Date[] {
  const monday = day.getDate() - ((day.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => new Date(day.getFullYear(), day.getMonth(), monday + i));
}
