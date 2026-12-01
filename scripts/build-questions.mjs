// data/work/batches/*.txt（コンパクト書式）＋ candidates.txt（知名度）＋ base30.json → data/questions.json
// 書式（1料理）:
//   名前|よみ|別名;別名|おしい;おしい|解説
//   穴:材料;材料;…        ← 明かす順。6つ目以降は最後まで見えない
//   - 工程の文。{材料名} と書くと、その穴になる
// ジャンル（タグ）と難易度（知名度から）は自動。タグを足すときは「名前|よみ|別名|おしい|解説|追加タグ;追加タグ」。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCandidates } from './work-stats.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bdir = join(root, 'data', 'work', 'batches');
const cands = new Map(readCandidates().map((c) => [c.name, c]));
const lines = (f) => { try { return readFileSync(join(root, 'data', 'work', f), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')); } catch { return []; } };
const excluded = new Set(lines('exclude.txt'));
const fameOv = new Map(lines('fame-override.txt').map((l) => { const i = l.lastIndexOf(':'); return [l.slice(0, i), Number(l.slice(i + 1))]; }));
const diffOf = { 5: 1, 4: 2, 3: 3, 2: 4, 1: 5 };
const errors = [];

function parse(file) {
  const out = [];
  let cur = null;
  const lines = readFileSync(join(bdir, file), 'utf8').split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const at = `${file}:${i + 1}`;
    if (!line || line.startsWith('#')) return;
    if (line.startsWith('穴:')) { cur.blanks = line.slice(2).split(';').map((s) => s.trim()).filter(Boolean); return; }
    if (line.startsWith('- ')) { cur.steps.push(line.slice(2).trim()); return; }
    const f = line.split('|');
    if (f.length < 5) { errors.push(`${at}: 見出しの項目が足りない: ${line}`); return; }
    cur = { at, answer: f[0].trim(), reading: f[1].trim(),
      aliases: (f[2] || '').split(';').map((s) => s.trim()).filter(Boolean),
      close: (f[3] || '').split(';').map((s) => s.trim()).filter(Boolean),
      note: f[4].trim(), extraTags: (f[5] || '').split(';').map((s) => s.trim()).filter(Boolean),
      blanks: [], steps: [] };
    out.push(cur);
  });
  return out;
}

const base = JSON.parse(readFileSync(join(root, 'data', 'work', 'base30.json'), 'utf8')).filter((b) => !excluded.has(b.answer)).map((b) => (fameOv.has(b.answer) ? { ...b, fame: fameOv.get(b.answer), difficulty: diffOf[fameOv.get(b.answer)] } : b));
const dishes = [];
const seen = new Set(base.map((b) => b.answer));
for (const file of readdirSync(bdir).filter((f) => f.endsWith('.txt')).sort()) {
  for (const d of parse(file)) {
    if (excluded.has(d.answer)) continue;
    const c0 = cands.get(d.answer);
    const c = c0 && fameOv.has(d.answer) ? { ...c0, fame: fameOv.get(d.answer) } : c0;
    if (!c) { errors.push(`${d.at}: 候補リストにない料理: ${d.answer}`); continue; }
    if (seen.has(d.answer)) { errors.push(`${d.at}: 重複: ${d.answer}`); continue; }
    seen.add(d.answer);
    // 工程で使っていない穴は外す
    const usedNames = new Set([...d.steps.join('').matchAll(/\{([^}]+)\}/g)].map((m) => m[1]));
    d.blanks = d.blanks.filter((b) => usedNames.has(b));
    // 答えや読みの一部になる穴（または答えを含む穴）は、先頭5つに置けないので後ろへ回す
    const bad = (b) => [d.answer, d.reading].some((w) => [...w].length >= 2 && (w.includes(b) || b.includes(w)));
    d.blanks = [...d.blanks.filter((b) => !bad(b)), ...d.blanks.filter(bad)];
    d.aliases = [...new Set(d.aliases)].filter((a) => a !== d.answer);
    d.close = [...new Set(d.close)].filter((a) => a !== d.answer);
    const idx = new Map(d.blanks.map((b, i) => [b, i]));
    if (d.blanks.filter((b) => !bad(b)).length < 5) errors.push(`${d.at} ${d.answer}: 答えと無関係な穴が5つ未満`);
    for (const a of d.aliases) if (d.blanks.slice(0, 5).includes(a)) errors.push(`${d.at} ${d.answer}: 別名と同じ穴: ${a}`);
    for (const cl of d.close) if ([d.answer, d.reading, ...d.aliases].includes(cl)) errors.push(`${d.at} ${d.answer}: おしいが正解と同じ: ${cl}`);
    const steps = d.steps.map((s) => s.replace(/\{([^}]+)\}/g, (_m, n) => {
      if (!idx.has(n)) { errors.push(`${d.at} ${d.answer}: 穴にない材料 {${n}}`); return '{0}'; }
      return `{${idx.get(n)}}`;
    }));
    const used = new Set([...steps.join('').matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])));
    d.blanks.forEach((b, i) => { if (!used.has(i)) errors.push(`${d.at} ${d.answer}: 穴を使っていない: ${b}`); });
    const vis = d.steps.map((x) => x.replace(/\{[^}]+\}/g, '')).join('\n');
    for (const w of [d.answer, d.reading, ...d.aliases]) if ([...w].length >= 2 && vis.includes(w)) errors.push(`${d.at} ${d.answer}: 見える文に答え/別名が出ている: ${w}`);
    if (!/^[ぁ-ゖー]+$/.test(d.reading)) errors.push(`${d.at} ${d.answer}: 読みがひらがなでない: ${d.reading}`);
    if (d.blanks.length < 5) errors.push(`${d.at} ${d.answer}: 穴が5つ未満`);
    if (steps.length < 3 || steps.length > 8) errors.push(`${d.at} ${d.answer}: 工程が3〜8行でない`);
    const sec = c.section;
    const tags = [sec.includes('・') ? sec.split('・')[0] : sec];
    if (sec === 'おやつ・デザート') tags[0] = 'おやつ';
    dishes.push({ answer: d.answer, reading: d.reading, aliases: d.aliases, close: d.close,
      difficulty: diffOf[c.fame], fame: c.fame, steps, blanks: d.blanks,
      tags: [...new Set([...tags, sec, ...d.extraTags])], note: d.note });
  }
}

// 並び順: 知名度が高いものほど先だが、少し混ぜる（固定シード）
let s = 20261123;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
dishes.forEach((d) => { d._k = -d.fame + rnd() * 1.6; });
dishes.sort((a, b) => a._k - b._k);

const all = [...base, ...dishes].map((q, i) => {
  const { _k, ...rest } = q;
  return { id: `d${String(i + 1).padStart(4, '0')}`, ...rest, id2: undefined };
}).map(({ id2, ...r }) => r);

if (errors.length) { console.log(errors.join('\n')); console.log(`エラー ${errors.length} 件`); process.exit(1); }
writeFileSync(join(root, 'data', 'questions.json'), JSON.stringify(all, null, 1) + '\n');
const have = new Set(all.map((q) => q.answer));
const remain = [...cands.values()].filter((c) => !have.has(c.name));
console.log(`書き出し: ${all.length} 問（新規 ${dishes.length}／候補の残り ${remain.length}）`);
if (process.argv.includes('--remain')) console.log(remain.map((c) => c.name).join(' '));
