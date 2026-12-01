import type { GameRecord } from '../core/game';

export const STORAGE_KEY = 'daily-recipe-quiz-v1';

interface SaveData {
  version: 1;
  /**
   * 記録の置き場所 → 記録。
   * 1日1問のときは日付（YYYY-MM-DD）、テストモードのときは `test:<問題id>`。
   */
  games: Record<string, GameRecord>;
  /** テストモードで、いま出している問題の番号（0始まり） */
  cursor?: number;
}

const empty = (): SaveData => ({ version: 1, games: {} });

/**
 * localStorage に書き込めない環境（容量超過・プライベートモードなど）でも、
 * そのセッションの間は遊べるように、書き込みに失敗したときだけメモリ上の内容を使う。
 */
let memory: SaveData | null = null;
let memoryOnly = false;

function isSaveData(x: unknown): x is SaveData {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as { version?: unknown; games?: unknown };
  return o.version === 1 && typeof o.games === 'object' && o.games !== null;
}

function load(): SaveData {
  if (memoryOnly && memory) return memory;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isSaveData(parsed)) return parsed;
    }
  } catch {
    // 読めないときは、空の状態から始める
  }
  return empty();
}

function save(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    memoryOnly = false;
    memory = null;
  } catch {
    memory = data;
    memoryOnly = true;
  }
}

export function loadRecord(date: string): GameRecord | undefined {
  return load().games[date];
}

export function saveRecord(date: string, record: GameRecord): void {
  const data = load();
  data.games[date] = record;
  save(data);
}

export function clearRecord(date: string): void {
  const data = load();
  delete data.games[date];
  save(data);
}

export function loadCursor(): number {
  const c = load().cursor;
  return typeof c === 'number' && Number.isInteger(c) && c >= 0 ? c : 0;
}

export function saveCursor(cursor: number): void {
  const data = load();
  data.cursor = cursor;
  save(data);
}
