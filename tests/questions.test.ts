import { describe, expect, it } from 'vitest';
import { MAX_STAGE } from '../src/core/game';
import { QUESTIONS } from '../src/core/questions';

/** 工程の文から、穴の番号（{n}）を取り出す */
const placeholders = (step: string): number[] =>
  [...step.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));

/** 穴を空にした、工程の文（最初から見えている部分） */
const visibleText = (steps: string[]): string => steps.map((s) => s.replace(/\{\d+\}/g, '')).join('\n');

const cases = QUESTIONS.map((q) => [q.id, q.answer, q] as const);

describe('questions.json（問題データの検証）', () => {
  it('問題が600問以上ある（約1年半分）', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(600);
  });

  it('id が d0001 から連番で、重複しない', () => {
    QUESTIONS.forEach((q, i) => {
      expect(q.id).toBe(`d${String(i + 1).padStart(4, '0')}`);
    });
  });

  it('answer が重複しない', () => {
    const answers = QUESTIONS.map((q) => q.answer);
    expect(new Set(answers).size).toBe(answers.length);
  });

  it('難易度が 1〜5 で、各レベルに最低1問ある', () => {
    const levels = new Set(QUESTIONS.map((q) => q.difficulty));
    for (const d of [1, 2, 3, 4, 5]) expect(levels.has(d as 1)).toBe(true);
    for (const q of QUESTIONS) expect([1, 2, 3, 4, 5]).toContain(q.difficulty);
  });

  it.each(cases)('%s %s: 基本の形式', (_id, _a, q) => {
    expect(q.reading).toMatch(/^[ぁ-ゖー]+$/);
    expect([1, 2, 3, 4, 5]).toContain(q.fame);
    expect(q.note.length).toBeGreaterThan(0);
    expect(q.tags.length).toBeGreaterThan(0);
    expect(new Set(q.aliases).size).toBe(q.aliases.length);
    expect(q.aliases).not.toContain(q.answer);
    expect(q.close).not.toContain(q.answer);
    expect(q).not.toHaveProperty('hints');
  });

  it.each(cases)('%s %s: 穴あきレシピの形式', (_id, _a, q) => {
    // 工程は3〜8行。空行や、閉じていない波かっこがない
    expect(q.steps.length).toBeGreaterThanOrEqual(3);
    expect(q.steps.length).toBeLessThanOrEqual(8);
    for (const s of q.steps) {
      expect(s.trim().length).toBeGreaterThan(0);
      expect(s.replace(/\{\d+\}/g, '')).not.toMatch(/[{}]/);
    }
    // 外すたびに1つ埋まり、最後の回答の前に MAX_STAGE-1 個まで明かす。それ以上の数の穴が要る
    expect(q.blanks.length).toBeGreaterThanOrEqual(MAX_STAGE - 1);
    for (const b of q.blanks) expect(b.trim().length).toBeGreaterThan(0);
    expect(new Set(q.blanks).size).toBe(q.blanks.length);
    // 穴の番号は blanks の範囲内で、すべての blanks がどこかで使われている
    const used = new Set(q.steps.flatMap(placeholders));
    for (const n of used) expect(n).toBeLessThan(q.blanks.length);
    q.blanks.forEach((_b, i) => expect(used.has(i)).toBe(true));
  });

  it.each(cases)('%s %s: 最初から見える文に、答え・読み・別名が出ていない', (_id, _a, q) => {
    const text = visibleText(q.steps);
    for (const w of [q.answer, q.reading, ...q.aliases]) {
      if ([...w].length >= 2) expect(text).not.toContain(w);
    }
  });

  it.each(cases)('%s %s: 終わる前に明かす材料（先頭5つ）が、答えそのものや答えの一部ではない', (_id, _a, q) => {
    for (const b of q.blanks.slice(0, MAX_STAGE - 1)) {
      // 別名は「マカロニグラタン」のように材料を含むことがあるので、答えと読みだけを調べる
      for (const w of [q.answer, q.reading]) {
        if ([...w].length < 2) continue;
        expect(w.includes(b)).toBe(false);
        expect(b.includes(w)).toBe(false);
      }
      expect(q.aliases).not.toContain(b);
    }
  });
});
