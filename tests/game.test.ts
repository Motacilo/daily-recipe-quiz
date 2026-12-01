import { describe, expect, it } from 'vitest';
import {
  isFinished,
  isSolved,
  newRecord,
  remainingGuesses,
  scoreOf,
  submitGuess,
  revealedCount,
  type GameRecord,
} from '../src/core/game';
import { QUESTIONS } from '../src/core/questions';

const q = QUESTIONS[0]!; // カレーライス

const play = (...inputs: string[]): GameRecord => {
  let r = newRecord(q);
  for (const s of inputs) r = submitGuess(r, q, s).record;
  return r;
};

describe('game', () => {
  it('最初は穴が1つも埋まっていなくて、6回答えられる', () => {
    const r = newRecord(q);
    expect(revealedCount(r, 6)).toBe(0);
    expect(remainingGuesses(r)).toBe(6);
    expect(isFinished(r)).toBe(false);
  });
  it('不正解のたびに穴が1つ埋まる', () => {
    const r = play('ラーメン');
    expect(revealedCount(r, 6)).toBe(1);
    expect(remainingGuesses(r)).toBe(5);
  });
  it('1回目で正解なら6点、n回目なら 7-n 点', () => {
    expect(scoreOf(play('カレー'))).toBe(6);
    expect(scoreOf(play('ラーメン', 'カレー'))).toBe(5);
    expect(scoreOf(play('a', 'b', 'c', 'd', 'e', 'カレー'))).toBe(1);
  });
  it('正解したら終わりで、全部の穴が埋まる', () => {
    const r = play('ラーメン', 'カレー');
    expect(isSolved(r)).toBe(true);
    expect(isFinished(r)).toBe(true);
    expect(revealedCount(r, 6)).toBe(6);
  });
  it('6回外すと終わりで、0点', () => {
    const r = play('a', 'b', 'c', 'd', 'e', 'f');
    expect(isSolved(r)).toBe(false);
    expect(isFinished(r)).toBe(true);
    expect(scoreOf(r)).toBe(0);
    expect(revealedCount(r, 6)).toBe(6);
  });
  it('終わる前に埋まる穴は、回答回数と同じで、最大5つまで', () => {
    const r = play('a', 'b', 'c', 'd', 'e');
    expect(isFinished(r)).toBe(false);
    expect(revealedCount(r, 8)).toBe(5);
    expect(remainingGuesses(r)).toBe(1);
  });
  it('おしいも1回に数える', () => {
    const { record, outcome } = submitGuess(newRecord(q), q, 'ハヤシライス');
    expect(outcome).toBe('close');
    expect(record.entries).toHaveLength(1);
  });
  it('空の入力・同じ答えの再入力は回数を使わない', () => {
    const r1 = play('ラーメン');
    expect(submitGuess(r1, q, '  ').outcome).toBe('empty');
    const again = submitGuess(r1, q, 'らーめん');
    expect(again.outcome).toBe('duplicate');
    expect(again.record).toBe(r1);
  });
  it('終わったあとの回答は受け付けない', () => {
    const r = play('カレー');
    const res = submitGuess(r, q, 'ラーメン');
    expect(res.outcome).toBe('finished');
    expect(res.record).toBe(r);
  });
});
