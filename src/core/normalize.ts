/**
 * 入力の正規化（企画設計書 §4.2）。
 * 全角・半角、ひらがな・カタカナ、長音、小書き文字の違いを吸収して比べられる形にする。
 */

const LONG_MARKS = /[\-‐‑‒–—―−ｰ－]/g;
const IGNORED = /[\s　・･、。,.'"“”()（）「」『』\[\]【】!！?？~〜]/g;

const SMALL_TO_LARGE: Record<string, string> = {
  ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お',
  っ: 'つ', ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ゎ: 'わ',
};

/** カタカナ → ひらがな（ァ〜ヶ の範囲） */
const toHiragana = (s: string): string =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** 全角半角・大小文字・カタカナを揃え、空白と記号を取り除く。長音は「ー」に統一する。 */
export function normalize(input: string): string {
  let s = input.normalize('NFKC').toLowerCase();
  s = s.replace(LONG_MARKS, 'ー');
  s = s.replace(IGNORED, '');
  return toHiragana(s);
}

/**
 * 照合用のゆるい形。normalize のうえで、長音を取り除き、小書き文字を大きい字にそろえる。
 * 「ちゃーはん」「ちやはん」「チャハン」を同じものとして扱うために使う。
 */
export function looseKey(input: string): string {
  const s = normalize(input).replace(/ー/g, '');
  return [...s].map((c) => SMALL_TO_LARGE[c] ?? c).join('');
}
