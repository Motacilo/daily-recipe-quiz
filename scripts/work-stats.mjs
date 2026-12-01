// data/work/candidates.txt の集計（件数・重複・既存30問との重複）
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 候補リストを読む。戻り値: [{ name, fame, section }] */
export function readCandidates() {
  const out = [];
  let section = '';
  for (const line of readFileSync(join(root, 'data', 'work', 'candidates.txt'), 'utf8').split('\n')) {
    if (/^# [^\s:：]+$/.test(line)) { section = line.slice(2).trim(); continue; }
    if (line.startsWith('#') || !line.trim()) continue;
    for (const tok of line.trim().split(/\s+/)) {
      const i = tok.lastIndexOf(':');
      out.push({ name: tok.slice(0, i), fame: Number(tok.slice(i + 1)), section });
    }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const c = readCandidates();
  const existing = new Set(JSON.parse(readFileSync(join(root, 'data', 'questions.json'), 'utf8')).slice(0, 30).map((q) => q.answer));
  const seen = new Set();
  const dup = [];
  for (const x of c) { if (seen.has(x.name)) dup.push(x.name); seen.add(x.name); }
  console.log('合計', c.length, '／重複', dup.length, dup.join(' '));
  console.log('既存30問と重複:', c.filter((x) => existing.has(x.name)).map((x) => x.name).join(' ') || 'なし');
  console.log('知名度の書式エラー:', c.filter((x) => !(x.fame >= 1 && x.fame <= 5)).map((x) => x.name).join(' ') || 'なし');
  const bySec = {}; for (const x of c) bySec[x.section] = (bySec[x.section] || 0) + 1; console.log(bySec);
  const byFame = {}; for (const x of c) byFame[x.fame] = (byFame[x.fame] || 0) + 1; console.log('知名度別', byFame);
}
