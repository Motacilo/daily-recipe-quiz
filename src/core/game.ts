import { judge } from './judge';
import { looseKey } from './normalize';
import { matchedPositions, openedMask } from './reveal';
import type { Question } from './types';

/** 回答できる回数。得点（1回目の正解 = 6点）の幅にもなる。 */
export const MAX_STAGE = 6;

export interface GuessEntry {
  text: string;
  verdict: 'correct' | 'close' | 'wrong' | 'partial';
}

/** 1日ぶんの記録。回答の履歴だけを持ち、他の状態はここから導く。 */
export interface GameRecord {
  questionId: string;
  entries: GuessEntry[];
}

export const newRecord = (q: Question): GameRecord => ({ questionId: q.id, entries: [] });

export const isSolved = (r: GameRecord): boolean => r.entries.some((e) => e.verdict === 'correct');

export const isFinished = (r: GameRecord): boolean => isSolved(r) || r.entries.length >= MAX_STAGE;

/**
 * 埋まっている穴の数。外した回数と同じだけ、先頭から埋まる。終わったら全部見せる。
 * 終わる前に埋まるのは最大 MAX_STAGE - 1（=5）個で、6個目以降は終わるまで見えない。
 */
export const revealedCount = (r: GameRecord, totalBlanks: number): number =>
  isFinished(r) ? totalBlanks : Math.min(totalBlanks, r.entries.length);

/** 得点。n 回目の回答で正解 = 7 - n 点（1回目で6点、6回目で1点）。不正解は0点。 */
export const scoreOf = (r: GameRecord): number => (isSolved(r) ? MAX_STAGE + 1 - r.entries.length : 0);

/** 残りの回答回数 */
export const remainingGuesses = (r: GameRecord): number =>
  isFinished(r) ? 0 : MAX_STAGE - r.entries.length;

export type SubmitOutcome = 'correct' | 'close' | 'wrong' | 'partial' | 'empty' | 'duplicate' | 'finished';

/**
 * 回答を1つ受け付ける。
 * 空の入力、すでに終わった日、同じ答えの入力し直しは、回数を使わずに record をそのまま返す。
 */
export function submitGuess(
  record: GameRecord,
  q: Question,
  input: string,
): { record: GameRecord; outcome: SubmitOutcome } {
  if (isFinished(record)) return { record, outcome: 'finished' };
  const verdict = judge(q, input);
  if (verdict === 'empty') return { record, outcome: 'empty' };
  const key = looseKey(input);
  if (record.entries.some((e) => looseKey(e.text) === key)) return { record, outcome: 'duplicate' };
  let v: GuessEntry['verdict'] = verdict;
  const text = input.trim();
  if (v !== 'correct') {
    // 名前の一部が合っていれば、その分を開ける。全部開いたら正解にする。
    const probe: GuessEntry[] = [...record.entries, { text, verdict: v }];
    if (openedMask(q, probe).every(Boolean)) v = 'correct';
    else if (v === 'wrong' && matchedPositions(q, text).size > 0) v = 'partial';
  }
  const entry: GuessEntry = { text, verdict: v };
  return { record: { ...record, entries: [...record.entries, entry] }, outcome: v };
}
