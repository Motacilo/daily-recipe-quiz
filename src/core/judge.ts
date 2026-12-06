import { looseKey } from './normalize';
import { sameGenre } from './reveal';
import type { Question } from './types';

/** empty: 入力が空 / correct: 正解 / close: おしい（同じジャンルの別の料理） / wrong: 不正解 */
export type Verdict = 'empty' | 'correct' | 'close' | 'wrong';

export function judge(q: Question, input: string): Verdict {
  const key = looseKey(input);
  if (key === '') return 'empty';
  const corrects = [q.answer, q.reading, ...q.aliases].map(looseKey);
  if (corrects.includes(key)) return 'correct';
  if (q.close.map(looseKey).includes(key)) return 'close';
  if (sameGenre(q, input)) return 'close';
  return 'wrong';
}
