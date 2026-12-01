import type { Question } from './types';

/** 最初の問題を出す日（日本時間）。ここを起点に1日1問ずつ進む。 */
export const START_DATE = '2026-11-23';

const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 日本時間の日付（YYYY-MM-DD）。端末のタイムゾーンに依存しない。 */
export function jstDate(now: Date): string {
  return new Date(now.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

/** b - a を日数で返す（YYYY-MM-DD 同士） */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

/** 公開開始日を #1 とした通し番号（開始日より前は 0 以下） */
export function dayNumber(date: string, start: string = START_DATE): number {
  return daysBetween(start, date) + 1;
}

/** その日の問題。問題数を使い切ったら先頭に戻る（M2 で問題を増やす前提）。 */
export function questionForDate(
  date: string,
  questions: readonly Question[],
  start: string = START_DATE,
): Question {
  const n = daysBetween(start, date);
  const i = ((n % questions.length) + questions.length) % questions.length;
  const q = questions[i];
  if (!q) throw new Error('問題データが空です');
  return q;
}

/** 次の日本時間 0:00 までのミリ秒 */
export function msUntilNextJstMidnight(now: Date): number {
  const jst = now.getTime() + JST_OFFSET_MS;
  return DAY_MS - (((jst % DAY_MS) + DAY_MS) % DAY_MS);
}
