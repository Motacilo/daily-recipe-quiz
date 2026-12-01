import { describe, expect, it } from 'vitest';
import { judge } from '../src/core/judge';
import { QUESTIONS } from '../src/core/questions';

const byAnswer = (a: string) => {
  const q = QUESTIONS.find((x) => x.answer === a);
  if (!q) throw new Error(`no question: ${a}`);
  return q;
};

describe('judge', () => {
  const curry = byAnswer('カレーライス');
  it('答え・読み・別名で正解になる', () => {
    expect(judge(curry, 'カレーライス')).toBe('correct');
    expect(judge(curry, 'かれーらいす')).toBe('correct');
    expect(judge(curry, 'カレー')).toBe('correct');
    expect(judge(curry, 'ライスカレー')).toBe('correct');
  });
  it('全角半角・カナの違い・空白を無視する', () => {
    expect(judge(curry, ' ｶﾚｰ ')).toBe('correct');
    expect(judge(curry, 'かれーらいす　')).toBe('correct');
  });
  it('同じジャンルの別の料理は「おしい」', () => {
    expect(judge(curry, 'ハヤシライス')).toBe('close');
    expect(judge(curry, 'はやしらいす')).toBe('close');
  });
  it('それ以外は不正解、空は空', () => {
    expect(judge(curry, 'ラーメン')).toBe('wrong');
    expect(judge(curry, '')).toBe('empty');
    expect(judge(curry, '  ・ ')).toBe('empty');
  });
  it('漢字の表記ゆれ（別名）を受け付ける', () => {
    expect(judge(byAnswer('唐揚げ'), 'から揚げ')).toBe('correct');
    expect(judge(byAnswer('麻婆豆腐'), 'マーボー豆腐')).toBe('correct');
    expect(judge(byAnswer('チャーハン'), '炒飯')).toBe('correct');
  });
  it('どの問題も、答え・読み・別名で正解になり、おしいリストの料理は正解にならない', () => {
    for (const q of QUESTIONS) {
      for (const w of [q.answer, q.reading, ...q.aliases]) expect(judge(q, w)).toBe('correct');
      for (const w of q.close) expect(judge(q, w)).toBe('close');
    }
  });
});
