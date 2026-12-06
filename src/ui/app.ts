import { TEST_MODE } from '../config';
import { START_DATE, dayNumber, isValidDate, jstDate, msUntilNextJstMidnight, questionForDate } from '../core/date';
import {
  MAX_STAGE,
  isFinished,
  isSolved,
  newRecord,
  remainingGuesses,
  revealedCount,
  scoreOf,
  submitGuess,
  type GameRecord,
  type SubmitOutcome,
} from '../core/game';
import { maskedName } from '../core/reveal';
import type { Question } from '../core/types';
import { h } from './dom';
import { playSound, type SoundKind } from './sound';
import { clearRecord, loadCursor, loadRecord, saveCursor, saveRecord } from './storage';

type Screen = 'play' | 'help';

interface MountOptions {
  /** 現在時刻（テスト用に差し替えられる） */
  now?: () => Date;
  /** URL の検索部分（?date=…／?q=…／?daily=1）。 */
  search?: string;
  /** テストモードにするか。省略すると config の TEST_MODE（?daily=1 で無効化できる） */
  testMode?: boolean;
  /** 0以上1未満の乱数（テスト用に差し替えられる） */
  random?: () => number;
  /** 効果音を鳴らす関数（テスト用に差し替えられる） */
  sound?: (kind: SoundKind) => void;
}

/** いま遊んでいる1問 */
interface Slot {
  /** 記録の置き場所 */
  key: string;
  q: Question;
  /** 問題の番号（テストモード: 何番目か／1日1問: 通し番号、開始日より前は 0 以下） */
  number: number;
  date: string | null;
}

const stars = (d: number): string => '★'.repeat(d) + '☆'.repeat(5 - d);

/** 穴の番号の記号（①②…）。20を超えたら (21) の形にする */
const circled = (i: number): string => (i < 20 ? String.fromCodePoint(0x2460 + i) : `(${i + 1})`);

const formatCountdown = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(total / 3600))}:${p(Math.floor((total % 3600) / 60))}:${p(total % 60)}`;
};

const NOTICES: Partial<Record<SubmitOutcome, string>> = {
  close: 'おしい！ 同じジャンルの別の料理です。穴が1つ埋まりました。',
  partial: 'いい線です！ 名前の一部が合っていて、その文字が開きました。穴も1つ埋まりました。',
  wrong: 'ちがいます。穴が1つ埋まりました。',
  duplicate: 'その答えはもう入力しています。',
  empty: '料理名を入力してください。',
};

/** 画面を root に描画する。戻り値は後片付け用の関数。 */
export function mount(root: HTMLElement, questions: readonly Question[], options: MountOptions = {}): () => void {
  const now = options.now ?? (() => new Date());
  const random = options.random ?? Math.random;
  const sound = options.sound ?? playSound;
  const params = new URLSearchParams(options.search ?? '');
  const testMode = options.testMode ?? (params.get('daily') === '1' ? false : TEST_MODE);
  const devParam = params.get('date');
  const devDate = !testMode && devParam && isValidDate(devParam) ? devParam : null;

  let screen: Screen = 'play';
  let notice = '';
  let renderedDate = '';
  let countdownEl: HTMLElement | null = null;

  // テストモードで、?q=d0005 や ?q=5 のように指定された問題から始める
  if (testMode) {
    const want = params.get('q');
    if (want) {
      const byId = questions.findIndex((x) => x.id === want);
      const byNo = /^\d+$/.test(want) ? Number(want) - 1 : -1;
      const index = byId >= 0 ? byId : byNo >= 0 && byNo < questions.length ? byNo : -1;
      if (index >= 0) saveCursor(index);
    }
  }

  const cursor = (): number => loadCursor() % questions.length;

  function currentSlot(): Slot {
    if (testMode) {
      const i = cursor();
      const q = questions[i];
      if (!q) throw new Error('問題データが空です');
      return { key: `test:${q.id}`, q, number: i + 1, date: null };
    }
    const date = devDate ?? jstDate(now());
    return { key: date, q: questionForDate(date, questions), number: dayNumber(date), date };
  }

  function moveTo(index: number): void {
    const n = questions.length;
    saveCursor(((index % n) + n) % n);
    notice = '';
    render();
  }

  function render(): void {
    const slot = currentSlot();
    renderedDate = slot.date ?? '';
    countdownEl = null;
    root.replaceChildren(
      header(),
      screen === 'help' ? helpView() : playView(slot),
      h('footer', { class: 'footer' }, '材料と工程は自分の言葉で書いたものです。誤りに気づいたら教えてください。'),
    );
    root.querySelector<HTMLInputElement>('input[name="guess"]')?.focus();
  }

  function header(): HTMLElement {
    const tab = (label: string, target: Screen) =>
      h('button', {
        type: 'button',
        class: screen === target ? 'tab active' : 'tab',
        'aria-current': screen === target ? 'page' : undefined,
        onclick: () => {
          screen = target;
          notice = '';
          render();
        },
      }, label);
    return h('header', { class: 'header' },
      h('h1', {}, 'レシピクイズ'),
      h('nav', { class: 'tabs' }, tab(testMode ? '問題' : '今日の問題', 'play'), tab('遊び方', 'help')),
    );
  }

  /** テストモードの操作バー（前へ／次へ／ランダム） */
  function testBar(): HTMLElement {
    const i = cursor();
    const btn = (label: string, onclick: () => void) => h('button', { type: 'button', class: 'mini', onclick }, label);
    return h('div', { class: 'testbar' },
      h('span', { class: 'testbar-label' }, `テストモード｜問題 ${i + 1} / ${questions.length}`),
      h('span', { class: 'testbar-buttons' },
        btn('← 前へ', () => moveTo(i - 1)),
        btn('次へ →', () => moveTo(i + 1)),
        btn('ランダム', () => {
          let next = Math.floor(random() * questions.length);
          if (questions.length > 1 && next === i) next = (next + 1) % questions.length;
          moveTo(next);
        }),
      ),
    );
  }

  function playView(slot: Slot): HTMLElement {
    const { q } = slot;
    const record: GameRecord = loadRecord(slot.key) ?? newRecord(q);
    const finished = isFinished(record);
    const revealed = revealedCount(record, q.blanks.length);

    const view = h('main', { class: 'main' });

    if (testMode) view.append(testBar());

    if (devDate) {
      view.append(h('div', { class: 'dev' },
        `動作確認用：${devDate} の問題を表示中。`,
        h('button', {
          type: 'button',
          class: 'link',
          onclick: () => {
            clearRecord(slot.key);
            notice = '';
            render();
          },
        }, 'この日の記録を消す'),
      ));
    }

    view.append(h('p', { class: 'meta' },
      !testMode && slot.number >= 1 ? `#${slot.number} ・ ` : null,
      slot.date,
      slot.date ? ' ・ ' : null,
      '難易度 ',
      h('span', { class: 'stars', 'aria-label': `難易度 ${q.difficulty} / 5` }, stars(q.difficulty)),
    ));

    if (finished) view.append(resultView(q, record, slot));
    else view.append(h('h2', { class: 'question' }, 'この料理は何でしょう？'));

    view.append(recipeView(q, revealed, finished));

    if (record.entries.length > 0) {
      view.append(h('ul', { class: 'guesses', 'aria-label': '回答の履歴' },
        ...record.entries.map((e) =>
          h('li', { class: `guess ${e.verdict}` },
            e.verdict === 'correct' ? '⭕ ' : e.verdict === 'close' ? '🔶 ' : e.verdict === 'partial' ? '🔸 ' : '❌ ',
            e.text,
            e.verdict === 'close' ? h('small', {}, '（おしい）') : e.verdict === 'partial' ? h('small', {}, '（一部一致）') : null,
          )),
      ));
    }

    if (!finished) {
      const name = maskedName(q, record.entries);
      view.append(h('p', { class: 'name-mask', 'aria-label': '料理名のよみ' },
        h('span', { class: 'name-label' }, '料理名（ひらがな） '),
        h('span', { class: 'name-chars' }, name),
        h('small', {}, `（${[...name].length}文字）`)));
      view.append(guessForm(q, slot, record));
    }
    return view;
  }

  /** 穴あきレシピ。revealed 個目までの穴が埋まっている。 */
  function recipeView(q: Question, revealed: number, finished: boolean): HTMLElement {
    const newest = !finished && revealed > 0 ? revealed - 1 : -1;
    const blank = (i: number): HTMLElement => {
      const text = q.blanks[i];
      if (text !== undefined && i < revealed) {
        return h('span', { class: i === newest ? 'blank filled new' : 'blank filled', 'data-blank': String(i) },
          h('span', { class: 'no', 'aria-hidden': 'true' }, circled(i)),
          text);
      }
      return h('span', { class: 'blank empty', 'data-blank': String(i), 'aria-label': `穴 ${i + 1}` },
        `（${circled(i)}）`);
    };
    const step = (text: string): HTMLElement =>
      h('li', { class: 'step' },
        ...text.split(/\{(\d+)\}/).map((part, k) => (k % 2 === 0 ? part : blank(Number(part)))));

    return h('section', { class: 'recipe', 'aria-label': '穴あきレシピ' },
      h('h3', {}, 'レシピ'),
      h('ol', { class: 'steps' }, ...q.steps.map(step)),
      h('p', { class: 'legend' },
        finished ? '穴に入る材料を、すべて表示しています。'
          : '同じ番号の穴には、同じ材料が入ります。外すたびに、穴が1つ埋まります。'),
    );
  }

  function guessForm(q: Question, slot: Slot, record: GameRecord): HTMLElement {
    const input = h('input', {
      type: 'text',
      name: 'guess',
      class: 'input',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      enterkeyhint: 'send',
      placeholder: '料理名（ひらがな・カタカナ・漢字どれでも）',
      'aria-label': '料理名',
    });
    return h('form', {
      class: 'form',
      onsubmit: (e: Event) => {
        e.preventDefault();
        const { record: next, outcome } = submitGuess(record, q, input.value);
        if (next !== record) saveRecord(slot.key, next);
        // 回答の音は、正解か不正解（おしいも含む）のときだけ。ボタンの音は回答では鳴らさない。
        if (outcome === 'correct') sound('correct');
        else if (outcome === 'close' || outcome === 'wrong' || outcome === 'partial') sound('incorrect');
        notice = NOTICES[outcome] ?? '';
        render();
      },
    },
      h('div', { class: 'row' }, input, h('button', { type: 'submit', class: 'primary' }, '答える')),
      h('p', { class: 'remaining' }, `あと ${remainingGuesses(record)} 回答えられます`),
      notice ? h('p', { class: 'notice', role: 'status' }, notice) : null,
    );
  }

  function resultView(q: Question, record: GameRecord, slot: Slot): HTMLElement {
    const solved = isSolved(record);
    const score = scoreOf(record);
    let footer: HTMLElement | null = null;
    if (testMode) {
      footer = h('div', { class: 'result-actions' },
        h('button', { type: 'button', class: 'primary', onclick: () => moveTo(cursor() + 1) }, '次の問題へ'),
        h('button', {
          type: 'button',
          class: 'secondary',
          onclick: () => {
            clearRecord(slot.key);
            notice = '';
            render();
          },
        }, 'もう一度やる'),
      );
    } else if (!devDate) {
      const countdown = h('span', { class: 'countdown' }, formatCountdown(msUntilNextJstMidnight(now())));
      countdownEl = countdown;
      footer = h('p', { class: 'next' }, '次の問題まで ', countdown);
    }
    return h('section', { class: `result ${solved ? 'win' : 'lose'}`, 'aria-live': 'polite' },
      h('p', { class: 'result-head' }, solved ? '正解！' : '残念…'),
      h('p', { class: 'result-answer' }, q.answer),
      h('p', { class: 'result-score' },
        solved
          ? `${record.entries.length} / ${MAX_STAGE} 回目で正解｜${score} 点`
          : `${MAX_STAGE} 回とも外れました｜0 点`),
      h('p', { class: 'result-note' }, q.note),
      footer,
    );
  }

  function helpView(): HTMLElement {
    return h('main', { class: 'main help' },
      h('h2', {}, '遊び方'),
      h('ol', {},
        h('li', {}, testMode
          ? '料理の「穴あきレシピ」が出ます。材料や調味料が（①）（②）のように隠れています。'
          : '毎日 0 時（日本時間）に、新しい穴あきレシピが 1 つ出ます。材料や調味料が（①）（②）のように隠れています。'),
        h('li', {}, 'レシピの手順から、何の料理かを推理して、料理名を入力しましょう。'),
        h('li', {}, '外すと、隠れていた材料が 1 つ明かされます。答えられるのは 6 回までです。同じ番号の穴には、同じ材料が入ります。'),
        h('li', {}, '少ないヒントで当てるほど高得点。1 回目で正解なら 6 点、6 回目なら 1 点、当てられないと 0 点です。'),
        h('li', {}, '同じジャンルの別の料理を答えると「おしい」と表示されます。'),
      ),
      h('h3', {}, '入力のしかた'),
      h('ul', {},
        h('li', {}, 'ひらがな・カタカナ・漢字、全角・半角のどれでも大丈夫です。'),
        h('li', {}, '「カレー」「カレーライス」のような呼び方の違いも受け付けます。'),
      ),
      testMode
        ? h('p', { class: 'small' }, 'いまはテスト中のため、日付に関係なく、何問でも続けて遊べます。')
        : h('p', { class: 'small' }, `公開開始日：${START_DATE}`),
    );
  }

  // ボタンを押したときの音。回答の送信ボタン（submit）は、正解・不正解の音を鳴らすので除く。
  // 画面は描き直されるので、root で受ける。
  const onClick = (e: Event): void => {
    const button = e.target instanceof Element ? e.target.closest('button') : null;
    if (button && button.type !== 'submit') sound('button');
  };
  root.addEventListener('click', onClick);

  // 1日1問のとき、日付が変わったら次の問題に切り替える。結果画面のカウントダウンも更新する。
  const timer = window.setInterval(() => {
    if (!testMode && !devDate && jstDate(now()) !== renderedDate) {
      notice = '';
      render();
      return;
    }
    if (countdownEl) countdownEl.textContent = formatCountdown(msUntilNextJstMidnight(now()));
  }, 1000);

  render();
  return () => {
    window.clearInterval(timer);
    root.removeEventListener('click', onClick);
  };
}
