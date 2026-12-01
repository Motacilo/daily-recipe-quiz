// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QUESTIONS } from '../src/core/questions';
import { mount } from '../src/ui/app';
import type { SoundKind } from '../src/ui/sound';

// 2026-11-23 12:00 JST = 公開開始日。1日1問のときの問題は QUESTIONS[0]（カレーライス）。
const NOW = new Date('2026-11-23T03:00:00Z');
const Q1 = QUESTIONS[0]!;
const Q2 = QUESTIONS[1]!;

let root: HTMLElement;
let destroy: () => void;
let sounds: SoundKind[];

const start = (testMode: boolean, search = '', random?: () => number) => {
  root = document.createElement('div');
  document.body.replaceChildren(root);
  sounds = [];
  destroy = mount(root, QUESTIONS, {
    now: () => NOW,
    search,
    testMode,
    sound: (k) => sounds.push(k),
    ...(random ? { random } : {}),
  });
};

const guess = (text: string) => {
  const input = root.querySelector<HTMLInputElement>('input[name="guess"]');
  const form = root.querySelector<HTMLFormElement>('form');
  if (!input || !form) throw new Error('入力欄がありません');
  input.value = text;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
};

/** 「答える」ボタンを実際に押す（クリック → 送信） */
const pressAnswerButton = (text: string) => {
  const input = root.querySelector<HTMLInputElement>('input[name="guess"]');
  const button = root.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!input || !button) throw new Error('入力欄がありません');
  input.value = text;
  button.click();
};

const click = (label: string) => {
  const b = [...root.querySelectorAll<HTMLButtonElement>('button')].find((x) => x.textContent === label);
  if (!b) throw new Error(`ボタンがありません: ${label}`);
  b.click();
};

/** 番号ごとの、埋まっている穴の数と、空いている穴の数（同じ番号の穴は1つに数える） */
const filled = () => new Set([...root.querySelectorAll('.blank.filled')].map((e) => e.getAttribute('data-blank'))).size;
const empty = () => new Set([...root.querySelectorAll('.blank.empty')].map((e) => e.getAttribute('data-blank'))).size;

beforeEach(() => localStorage.clear());
afterEach(() => destroy());

describe('穴あきレシピの画面（1日1問）', () => {
  it('最初は穴がすべて空いていて、答えは見えない', () => {
    start(false);
    expect(filled()).toBe(0);
    expect(empty()).toBe(Q1.blanks.length);
    expect(root.querySelector('.recipe')?.textContent).toContain('一口大に切る');
    expect(root.querySelector('.recipe')?.textContent).toContain('①');
    expect(root.textContent).not.toContain(Q1.answer);
    expect(root.textContent).toContain('#1');
    expect(root.querySelector('.testbar')).toBeNull();
  });

  it('外すと、先頭の穴から1つずつ埋まる', () => {
    start(false);
    guess('ラーメン');
    expect(filled()).toBe(1);
    expect(root.querySelector('.blank.filled')?.textContent).toContain(Q1.blanks[0]!);
    guess('うどん');
    expect(filled()).toBe(2);
    expect(root.querySelector('.guesses')?.textContent).toContain('うどん');
    expect(root.querySelector('.remaining')?.textContent).toContain('4');
  });

  it('同じ番号の穴は、いっしょに埋まる', () => {
    start(false);
    guess('ラーメン');
    const same = root.querySelectorAll(`.blank.filled[data-blank="0"]`);
    expect(same.length).toBeGreaterThanOrEqual(2); // にんじんは2か所に出てくる
  });

  it('おしいと、同じ答えの再入力は、それぞれ専用の表示になる', () => {
    start(false);
    guess('ハヤシライス');
    expect(root.querySelector('.notice')?.textContent).toContain('おしい');
    guess('ハヤシライス');
    expect(root.querySelector('.notice')?.textContent).toContain('もう入力');
    expect(filled()).toBe(1); // 2回目は回数を使わない
  });

  it('正解すると結果が出て、入力欄が消え、全部の穴が埋まる', () => {
    start(false);
    guess('ラーメン');
    guess('カレー');
    expect(root.querySelector('.result')?.textContent).toContain('カレーライス');
    expect(root.querySelector('.result-score')?.textContent).toContain('5 点');
    expect(root.querySelector('form')).toBeNull();
    expect(filled()).toBe(Q1.blanks.length);
    expect(empty()).toBe(0);
    expect(root.querySelector('.countdown')).not.toBeNull();
  });

  it('6回外すと答えが表示される', () => {
    start(false);
    for (const w of ['a', 'b', 'c', 'd', 'e']) guess(w);
    expect(filled()).toBe(5);
    expect(empty()).toBe(Q1.blanks.length - 5); // 6つ目以降は、終わるまで見えない
    guess('f');
    expect(root.querySelector('.result.lose')?.textContent).toContain('カレーライス');
    expect(root.querySelector('.result-score')?.textContent).toContain('0 点');
    expect(empty()).toBe(0);
  });

  it('再読み込みしても記録が残る', () => {
    start(false);
    guess('ラーメン');
    destroy();
    start(false);
    expect(filled()).toBe(1);
  });

  it('遊び方の画面に切り替えられる', () => {
    start(false);
    click('遊び方');
    expect(root.querySelector('.help')?.textContent).toContain('穴');
    click('今日の問題');
    expect(root.querySelector('.recipe')).not.toBeNull();
  });

  it('?date= で別の日の問題を出せる', () => {
    start(false, '?date=2026-11-24');
    expect(root.textContent).toContain('2026-11-24');
    expect(root.querySelector('.dev')).not.toBeNull();
    expect(root.textContent).toContain('#2');
    expect(root.querySelector('.recipe')?.textContent).toContain('皮をむいて');
  });
});

describe('テストモード（何問でも）', () => {
  it('問題の番号と、前へ・次へ・ランダムが出る', () => {
    start(true);
    expect(root.querySelector('.testbar')?.textContent).toContain(`問題 1 / ${QUESTIONS.length}`);
    expect(root.querySelector('.countdown')).toBeNull();
  });

  it('同じ日に、続けて何問でも遊べて、それぞれの記録が残る', () => {
    start(true);
    guess(Q1.answer);
    expect(root.querySelector('.result.win')).not.toBeNull();
    click('次の問題へ');
    expect(root.querySelector('.testbar')?.textContent).toContain('問題 2');
    expect(filled()).toBe(0);
    expect(root.querySelector('.result')).toBeNull();
    guess(Q2.answer);
    expect(root.querySelector('.result.win')?.textContent).toContain(Q2.answer);
    click('次の問題へ');
    click('← 前へ');
    click('← 前へ');
    expect(root.querySelector('.result.win')?.textContent).toContain(Q1.answer);
  });

  it('途中で次の問題へ飛ばしても、戻ると続きから遊べる', () => {
    start(true);
    guess('ラーメン');
    click('次へ →');
    expect(filled()).toBe(0);
    click('← 前へ');
    expect(filled()).toBe(1);
  });

  it('「もう一度やる」で、その問題の記録を消してやり直せる', () => {
    start(true);
    guess(Q1.answer);
    click('もう一度やる');
    expect(root.querySelector('.result')).toBeNull();
    expect(filled()).toBe(0);
    expect(root.querySelector('form')).not.toBeNull();
  });

  it('いま出している問題は、再読み込みしても変わらない', () => {
    start(true);
    click('次へ →');
    destroy();
    start(true);
    expect(root.querySelector('.testbar')?.textContent).toContain('問題 2');
  });

  it('最後の問題の次は先頭に、先頭の前は最後に進む', () => {
    start(true);
    click('← 前へ');
    expect(root.querySelector('.testbar')?.textContent).toContain(`問題 ${QUESTIONS.length}`);
    click('次へ →');
    expect(root.querySelector('.testbar')?.textContent).toContain('問題 1 /');
  });

  it('ランダムは、いまの問題とは別の問題に移る', () => {
    start(true, '', () => 0); // 乱数が0 → 先頭 = いまの問題 → 次の問題にずらす
    click('ランダム');
    expect(root.querySelector('.testbar')?.textContent).toContain('問題 2');
  });

  it('?q= で指定した問題から始められる', () => {
    start(true, '?q=d0005');
    expect(root.querySelector('.testbar')?.textContent).toContain('問題 5');
    destroy();
    start(true, '?q=7');
    expect(root.querySelector('.testbar')?.textContent).toContain('問題 7');
  });

  it('?daily=1 を付けると、テストモードのままでも1日1問の動きになる', () => {
    root = document.createElement('div');
    document.body.replaceChildren(root);
    destroy = mount(root, QUESTIONS, { now: () => NOW, search: '?daily=1', testMode: undefined });
    expect(root.querySelector('.testbar')).toBeNull();
    expect(root.textContent).toContain('#1');
  });
});

describe('効果音', () => {
  it('正解のときは正解の音、不正解（おしいも）のときは不正解の音だけが鳴る', () => {
    start(false);
    pressAnswerButton('ラーメン');
    expect(sounds).toEqual(['incorrect']);
    pressAnswerButton('ハヤシライス');
    expect(sounds).toEqual(['incorrect', 'incorrect']);
    pressAnswerButton('カレー');
    expect(sounds).toEqual(['incorrect', 'incorrect', 'correct']);
  });

  it('「答える」ボタンでは、ボタンの音を鳴らさない', () => {
    start(false);
    pressAnswerButton('ラーメン');
    expect(sounds).not.toContain('button');
  });

  it('空の入力と、同じ答えの再入力では、何も鳴らさない', () => {
    start(false);
    pressAnswerButton('');
    pressAnswerButton('ラーメン');
    sounds.length = 0;
    pressAnswerButton('ラーメン');
    expect(sounds).toEqual([]);
  });

  it('それ以外のボタン（タブ・前へ・次へ・ランダム・次の問題へ・もう一度やる）ではボタンの音が鳴る', () => {
    start(true, '', () => 0);
    click('遊び方');
    click('問題');
    click('次へ →');
    click('← 前へ');
    click('ランダム');
    expect(sounds).toEqual(['button', 'button', 'button', 'button', 'button']);
    sounds.length = 0;
    guess(QUESTIONS[1]!.answer); // ランダムで問題2に移っている
    expect(sounds).toEqual(['correct']);
    click('もう一度やる');
    click('次へ →');
    expect(sounds).toEqual(['correct', 'button', 'button']);
  });

  it('1日1問のモードでも、ボタンの音が鳴る', () => {
    start(false, '?date=2026-11-24');
    click('遊び方');
    click('今日の問題');
    expect(sounds).toEqual(['button', 'button']);
  });

  it('後片付けのあとは、ボタンの音が鳴らない', () => {
    start(false);
    destroy();
    root.querySelector<HTMLButtonElement>('.tab')?.click();
    expect(sounds).toEqual([]);
    start(false); // afterEach の destroy 用
  });
});
