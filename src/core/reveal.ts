import { normalize } from './normalize';
import type { Question } from './types';

/**
 * 料理名の部分点。回答と正解のよみ（ひらがな）で、2文字以上つづけて一致した所を「開ける」。
 * 同じジャンルの別の料理（パスタ同士など）は「おしい」と知らせるだけで、文字は開けない。
 * 開けた所が正解のよみ全体になったら、正解として扱う（game.ts）。
 */

/** 開く最小の連続文字数 */
export const MIN_RUN = 2;

const SMALL: Record<string, string> = {
  ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お', っ: 'つ', ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ゎ: 'わ',
};

/** 長さを変えずに、小書き文字を大きい字にそろえた文字の並び */
const keyChars = (s: string): string[] => [...normalize(s)].map((c) => SMALL[c] ?? c);

/** 言い換え（同じ意味の語）。回答側をこれらに置き換えた形も試す。 */
const SYNONYMS: string[][] = [
  ['ぱすた', 'すぱげってぃ', 'すぱげてぃ', 'すぱげっち'],
];

/**
 * ジャンル。words が正解のよみにあれば、そのジャンルとみなす。
 * members は、そのジャンルの代表的な料理（よみ）。回答がこれに一致したら「おしい」にする。
 */
const GENRES: { words: string[]; members: string[] }[] = [
  {
    words: ['すぱげってぃ', 'ぱすた'],
    members: ['ぺぺろんちーの', 'かるぼなーら', 'ぼろねーぜ', 'ぼんごれ', 'あらびあーた', 'ぽもどーろ', 'じぇのべーぜ',
      'みーとそーす', 'なぽりたん', 'ぺんね', 'ふぃっとぅちーね', 'らざにあ', 'ぺぺろんちーに', 'ぺすとぱすた'],
  },
  {
    words: ['かれー'],
    members: ['ぐりーんかれー', 'れっどかれー', 'まっさまんかれー', 'すーぷかれー', 'さぐかれー', 'きーまかれー', 'かれーらいす'],
  },
  {
    words: ['やきそば', 'やきうどん'],
    members: ['やきそば', 'やきうどん', 'あんかけやきそば', 'ふるやきそば'],
  },
  {
    words: ['らーめん', 'つけめん', 'ちゃんぽん', 'たんめん'],
    members: ['らーめん', 'つけめん', 'ちゃんぽん', 'たんめん', 'しおらーめん', 'みそらーめん', 'とんこつらーめん', 'しょうゆらーめん'],
  },
  {
    words: ['うどん'],
    members: ['うどん', 'かけうどん', 'きつねうどん', 'かまたまうどん', 'さぬきうどん', 'にくうどん', 'ぶっかけうどん', 'きしめん', 'ほうとう'],
  },
  {
    words: ['そば'],
    members: ['そば', 'ざるそば', 'かけそば', 'たぬきそば', 'にしんそば', 'とろろそば', 'もりそば'],
  },
  {
    words: ['そうめん', 'ひやむぎ'],
    members: ['そうめん', 'ひやむぎ', 'にゅうめん'],
  },
  {
    words: ['どん'],
    members: ['かつどん', 'おやこどん', 'ぎゅうどん', 'てんどん', 'かいせんどん', 'ぶたどん', 'さけいくらどん', 'たにんどん'],
  },
  {
    words: ['すーぷ', 'しる'],
    members: ['みそしる', 'とんじる', 'けんちんじる', 'こーんすーぷ', 'すまししる', 'かきたましる', 'ぽたーじゅ'],
  },
  {
    words: ['さらだ'],
    members: ['さらだ', 'しーざーさらだ', 'ぽてとさらだ', 'まかろにさらだ', 'こーるすろー'],
  },
  {
    words: ['ちゃーはん'],
    members: ['ちゃーはん', 'ぴらふ', 'ぱえりあ', 'りぞっと', 'おむらいす', 'びりやに'],
  },
];

const keyStr = (s: string): string => keyChars(s).join('');

function variants(text: string): string[] {
  const base = keyStr(text);
  const out = new Set([base]);
  for (const group of SYNONYMS) {
    const g = group.map(keyStr);
    for (const from of g) {
      if (!base.includes(from)) continue;
      for (const to of g) if (to !== from) out.add(base.split(from).join(to));
    }
  }
  return [...out];
}

/** 正解のよみ（ひらがな）。画面では1文字ずつ開く。 */
export const targetChars = (q: Question): string[] => [...normalize(q.reading)];

/** 2つの文字列で、2文字以上つづけて一致した、t 側の位置 */
function runs(t: string[], g: string[]): Set<number> {
  const out = new Set<number>();
  let prev: number[] = new Array<number>(g.length + 1).fill(0);
  for (let i = 1; i <= t.length; i++) {
    const cur: number[] = new Array<number>(g.length + 1).fill(0);
    for (let j = 1; j <= g.length; j++) {
      if (t[i - 1] === g[j - 1]) {
        const len = (prev[j - 1] ?? 0) + 1;
        cur[j] = len;
        if (len >= MIN_RUN) for (let k = 0; k < len; k++) out.add(i - 1 - k);
      }
    }
    prev = cur;
  }
  return out;
}

interface Unit { key: string; from: number; to: number }

const isKana = (c: string): boolean => /[ぁ-ゖー]/.test(c);

/**
 * 正解の表記（漢字まじり）の1文字ごとに、よみのどこにあたるかを対応づける。
 * かな文字はそのまま、漢字の連なりは、次のかな文字までのよみ全体にあたる。合わなければ null。
 */
function answerUnits(q: Question): Unit[] | null {
  const a = [...normalize(q.answer)];
  const r = keyChars(q.reading);
  const units: Unit[] = [];
  let p = 0;
  for (let i = 0; i < a.length; ) {
    const c = a[i] as string;
    if (isKana(c)) {
      const k = SMALL[c] ?? c;
      if (r[p] !== k) return null;
      units.push({ key: k, from: p, to: p + 1 });
      p++; i++;
      continue;
    }
    let j = i;
    while (j < a.length && !isKana(a[j] as string)) j++;
    let end = r.length;
    if (j < a.length) {
      const anchor = SMALL[a[j] as string] ?? (a[j] as string);
      end = r.indexOf(anchor, p + 1);
      if (end < 0) return null;
    }
    for (let k = i; k < j; k++) units.push({ key: a[k] as string, from: p, to: end });
    p = end; i = j;
  }
  return p === r.length ? units : null;
}

/** text が、正解のよみと2文字以上つづけて一致した位置（漢字の表記での一致も、よみの位置に直して数える） */
export function matchedPositions(q: Question, text: string): Set<number> {
  const out = new Set<number>();
  const t = keyChars(q.reading);
  const units = answerUnits(q);
  for (const v of variants(text)) {
    const g = [...v];
    for (const i of runs(t, g)) out.add(i);
    if (units) {
      for (const u of runs(units.map((x) => x.key), g)) {
        const unit = units[u] as Unit;
        for (let i = unit.from; i < unit.to; i++) out.add(i);
      }
    }
  }
  return out;
}

/** 回答が、正解と同じジャンルの代表的な料理か */
export function sameGenre(q: Question, text: string): boolean {
  const t = keyChars(q.reading).join('');
  const k = keyStr(text);
  return GENRES.some((g) => g.words.some((w) => t.includes(keyStr(w))) && g.members.some((m) => keyStr(m) === k));
}

export interface RevealEntry {
  text: string;
  verdict: 'correct' | 'close' | 'wrong' | 'partial';
}

/** これまでの回答で開いている位置（正解のよみの文字ごと） */
export function openedMask(q: Question, entries: readonly RevealEntry[]): boolean[] {
  const n = targetChars(q).length;
  const mask = new Array<boolean>(n).fill(false);
  for (const e of entries) {
    if (e.verdict === 'correct') return mask.fill(true);
    for (const i of matchedPositions(q, e.text)) mask[i] = true;
  }
  return mask;
}

/** 表示用。開いていない文字は □。 */
export function maskedName(q: Question, entries: readonly RevealEntry[]): string {
  const chars = targetChars(q);
  const mask = openedMask(q, entries);
  return chars.map((c, i) => (mask[i] ? c : '□')).join('');
}
