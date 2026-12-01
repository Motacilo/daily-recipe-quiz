import { describe, expect, it } from 'vitest';
import {
  dayNumber,
  daysBetween,
  isValidDate,
  jstDate,
  msUntilNextJstMidnight,
  questionForDate,
} from '../src/core/date';
import { QUESTIONS } from '../src/core/questions';

describe('date', () => {
  it('日本時間の日付を、UTCの時刻から正しく出す', () => {
    expect(jstDate(new Date('2026-11-22T14:59:59Z'))).toBe('2026-11-22');
    expect(jstDate(new Date('2026-11-22T15:00:00Z'))).toBe('2026-11-23');
  });
  it('日数と通し番号', () => {
    expect(daysBetween('2026-11-23', '2026-11-30')).toBe(7);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(dayNumber('2026-11-23', '2026-11-23')).toBe(1);
    expect(dayNumber('2026-11-25', '2026-11-23')).toBe(3);
  });
  it('日付の形式チェック', () => {
    expect(isValidDate('2026-11-23')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026-1-1')).toBe(false);
    expect(isValidDate('abc')).toBe(false);
  });
  it('開始日は先頭の問題、翌日は次の問題、使い切ったら先頭に戻る', () => {
    const start = '2026-11-23';
    expect(questionForDate('2026-11-23', QUESTIONS, start)).toBe(QUESTIONS[0]);
    expect(questionForDate('2026-11-24', QUESTIONS, start)).toBe(QUESTIONS[1]);
    // 問題数ぶん進むと先頭に戻る（問題数に依存しないよう、日付を計算して確かめる）
    const back = new Date(Date.UTC(2026, 10, 23) + QUESTIONS.length * 86400000).toISOString().slice(0, 10);
    expect(questionForDate(back, QUESTIONS, start)).toBe(QUESTIONS[0]);
    expect(questionForDate('2026-11-22', QUESTIONS, start)).toBe(QUESTIONS[QUESTIONS.length - 1]);
  });
  it('次の0時までの時間', () => {
    expect(msUntilNextJstMidnight(new Date('2026-11-23T14:00:00Z'))).toBe(60 * 60 * 1000); // JST 23:00
    expect(msUntilNextJstMidnight(new Date('2026-11-22T15:00:00Z'))).toBe(24 * 60 * 60 * 1000); // JST 0:00
  });
});
