import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '../src/core/questions';
import { newRecord, submitGuess, isSolved } from '../src/core/game';
import { maskedName } from '../src/core/reveal';

const q = QUESTIONS.find((x) => x.answer === '和風きのこパスタ')!;
const play = (...inputs: string[]) => {
  let r = newRecord(q);
  const outs: string[] = [];
  for (const i of inputs) { const s = submitGuess(r, q, i); r = s.record; outs.push(s.outcome); }
  return { r, outs };
};

describe('名前の部分点', () => {
  it('最初は全部伏せ字で、文字数が分かる', () => {
    expect(maskedName(q, [])).toBe('□□□□□□□□□');
  });
  it('部分一致で、一致した文字が開く', () => {
    const { r, outs } = play('キノコパスタ');
    expect(outs).toEqual(['partial']);
    expect(maskedName(q, r.entries)).toBe('□□□きのこぱすた');
  });
  it('部分一致が重なって全部開いたら正解', () => {
    const { r, outs } = play('キノコパスタ', '和風パスタ');
    expect(outs).toEqual(['partial', 'correct']);
    expect(isSolved(r)).toBe(true);
  });
  it('漢字で答えても、よみの位置に直して開く', () => {
    const { r, outs } = play('和風パスタ');
    expect(outs).toEqual(['partial']);
    expect(maskedName(q, r.entries)).toBe('わふう□□□ぱすた');
  });
  it('スパゲティはパスタと同じ扱い', () => {
    const { outs } = play('きのこスパゲティ');
    expect(outs).toEqual(['partial']);
  });
  it('同じジャンルの別の料理だと「おしい」だけで、文字は開かない', () => {
    const { r, outs } = play('ペペロンチーノ');
    expect(outs).toEqual(['close']);
    expect(maskedName(q, r.entries)).toBe('□□□□□□□□□');
  });
  it('1文字だけの一致は開かない', () => {
    const { r, outs } = play('うどん');
    expect(outs).toEqual(['wrong']);
    expect(maskedName(q, r.entries)).toBe('□□□□□□□□□');
  });
  it('麺でも、パスタとうどんは別のジャンル', () => {
    const { outs } = play('うどん');
    expect(outs).toEqual(['wrong']);
    const soba = QUESTIONS.find((x) => x.answer === 'ざるそば')!;
    expect(submitGuess(newRecord(soba), soba, 'うどん').outcome).toBe('wrong');
    expect(submitGuess(newRecord(soba), soba, 'かけそば').outcome).toBe('close');
    const ramen = QUESTIONS.find((x) => x.answer === 'ラーメン')!;
    expect(submitGuess(newRecord(ramen), ramen, 'パスタ').outcome).toBe('wrong');
    expect(submitGuess(newRecord(ramen), ramen, 'つけ麺').outcome).toBe('close');
  });
  it('おしい（authored）でも、文字は開かない', () => {
    const c = QUESTIONS.find((x) => x.answer === '青椒肉絲')!;
    const { record } = submitGuess(newRecord(c), c, c.close[0] ?? 'ほげ');
    expect(maskedName(c, record.entries)).toMatch(/^□+$/);
  });
});
