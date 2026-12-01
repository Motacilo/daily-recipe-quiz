// 友人テスト用の問題一覧（HTML）を data/questions.json から作る。
// 使い方: node scripts/make-test-sheet.mjs
// 出力: docs/友人テスト用_問題一覧.html（ブラウザで開く。印刷もできる）
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const questions = JSON.parse(readFileSync(join(root, 'data', 'questions.json'), 'utf8'));

const MAX_BEFORE_END = 5; // 最後の回答の前に明かす穴の数
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const circled = (i) => (i < 20 ? String.fromCodePoint(0x2460 + i) : `(${i + 1})`);
const stars = (d) => '★'.repeat(d) + '☆'.repeat(5 - d);

/** 工程の文を、穴を（①）の形にして HTML にする。filled の番号は材料名で埋める。 */
const stepHtml = (text, blanks, filled) =>
  text
    .split(/\{(\d+)\}/)
    .map((part, k) => {
      if (k % 2 === 0) return esc(part);
      const i = Number(part);
      return filled.has(i)
        ? `<b class="f">${esc(blanks[i])}</b>`
        : `<span class="b">（${circled(i)}）</span>`;
    })
    .join('');

const items = questions.map((q, n) => {
  const empty = new Set();
  const recipe = q.steps.map((s) => `<li>${stepHtml(s, q.blanks, empty)}</li>`).join('');
  const hints = q.blanks
    .slice(0, MAX_BEFORE_END)
    .map(
      (b, i) =>
        `<details><summary>外したら開く：ヒント${i + 1}</summary><p>${circled(i)} ＝ <b class="f">${esc(b)}</b></p></details>`,
    )
    .join('');
  const rest = q.blanks.slice(MAX_BEFORE_END);
  const all = q.blanks.map((b, i) => `${circled(i)} ${esc(b)}`).join('　');
  const answer =
    `<details class="ans"><summary>答えを見る</summary>` +
    `<p class="a">${esc(q.answer)}</p>` +
    `<p class="s">全部の穴：${all}</p>` +
    (rest.length ? `<p class="s">（${rest.length}個は、ヒントとしては出さない穴）</p>` : '') +
    `<p class="s">${esc(q.note)}</p></details>`;
  return `
<section class="q">
  <h2><span class="no">${n + 1}</span> この料理は何でしょう？ <span class="lv">${stars(q.difficulty)}</span></h2>
  <ol class="r">${recipe}</ol>
  ${hints}
  ${answer}
  <p class="rec">何個目のヒントで分かった？　□ 0個　□ 1　□ 2　□ 3　□ 4　□ 5　□ 分からない<br>
  メモ（分かりにくかった所・ヒントの順番など）：<span class="line"></span></p>
</section>`;
});

const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>レシピクイズ 友人テスト用 問題一覧</title>
<style>
body{font-family:system-ui,-apple-system,'Hiragino Sans','Yu Gothic UI',Meiryo,sans-serif;max-width:680px;margin:0 auto;padding:16px;line-height:1.7;color:#2b2118;background:#fffaf3}
h1{font-size:1.4rem} .intro{background:#fff;border:1px solid #eadfce;border-radius:10px;padding:8px 16px}
.q{background:#fff;border:1px solid #eadfce;border-radius:12px;padding:12px 16px;margin:16px 0;break-inside:avoid}
.q h2{font-size:1.05rem;margin:0 0 8px}.no{display:inline-block;background:#d9622b;color:#fff;border-radius:999px;min-width:1.8em;text-align:center;margin-right:6px}
.lv{color:#d9622b;font-size:.85rem;margin-left:6px}
.r{margin:4px 0 8px;padding-left:1.4em}.r li{padding:2px 0}
.b{background:#f3ece1;color:#7a6a5a;font-weight:700;border-radius:6px;padding:0 6px;white-space:nowrap}
.f{background:#e9f6ee;color:#2f8f4e;border-radius:6px;padding:0 6px}
details{margin:4px 0}summary{cursor:pointer;color:#7a6a5a;font-size:.9rem}details p{margin:2px 0 2px 1em}
.ans{border-top:1px dashed #eadfce;margin-top:8px;padding-top:6px}.a{font-size:1.3rem;font-weight:800}.s{font-size:.85rem;color:#7a6a5a}
.rec{font-size:.85rem;border-top:1px dashed #eadfce;margin:8px 0 0;padding-top:6px}.line{display:inline-block;border-bottom:1px solid #999;min-width:12em}
@media print{body{background:#fff}details{display:none}}
</style></head><body>
<h1>レシピクイズ 友人テスト用 問題一覧（全${questions.length}問）</h1>
<div class="intro">
<p><b>遊び方：</b>穴あきレシピ（（①）（②）…の所に材料や調味料が入ります）を見て、何の料理かを当てます。分からなければ「ヒント」を1つずつ開いてください（同じ番号の穴には同じ材料が入ります）。<b>少ないヒントで当てるほど高得点</b>です。</p>
<p><b>見てほしい点：</b>① 最初の状態で、手がかりが少なすぎ・多すぎないか　② ヒントの出る順番は自然か　③ 分かりにくい文・不自然な材料はないか</p>
<p class="s">※ 答えは「答えを見る」の中にあります。先に開かないでください。</p>
</div>
${items.join('\n')}
</body></html>
`;

const out = join(root, 'docs', '友人テスト用_問題一覧.html');
writeFileSync(out, html);
console.log(`wrote ${out} (${questions.length} questions)`);
