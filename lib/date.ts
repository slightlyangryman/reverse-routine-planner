// 모든 날짜는 "YYYY-MM-DD" 문자열로 다루고, 오늘은 프로필 timezone(기본 Asia/Seoul) 기준으로 구한다.

export function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz || "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function dow(dateStr: string): number {
  // 달력 날짜의 요일은 timezone과 무관 → UTC 기준으로 계산
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=일 ... 6=토
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** 해당 날짜가 속한 주의 월요일 */
export function weekStart(dateStr: string): string {
  const w = dow(dateStr); // 0=일
  const offset = w === 0 ? -6 : 1 - w;
  return addDays(dateStr, offset);
}

export function weekDates(dateStr: string): string[] {
  const start = weekStart(dateStr);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const DOW_KO = ["일", "월", "화", "수", "목", "금", "토"];

export function fmtDate(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${m}월 ${d}일 (${DOW_KO[dow(dateStr)]})`;
}

export function fmtMinutes(min: number | null | undefined): string {
  if (min == null || min <= 0) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}시간 ${m}분`;
  if (h) return `${h}시간`;
  return `${m}분`;
}
