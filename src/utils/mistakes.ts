import type {MistakeRecord, MistakeSource} from '../types';
import {stripRubyHtml} from './ruby';

export const MAX_MISTAKE_BANK = 150;
export const MAX_CARD_NOTES = 1500;
export const MAX_NOTE_LENGTH = 400;

export interface MistakeInput {
  id: string;
  source: MistakeSource;
  categoryLabel: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  lastPickedIndex?: number;
  explanation: string;
}

const VALID_SOURCES = new Set<MistakeSource>([
  'quiz',
  'dokkai',
  'n2-gokeisei',
  'n2-cloze',
  'n2-usage',
  'n2-paraphrase',
  'traps',
  'diagnostic',
  'mock',
]);

export function recordMistakes(
  existing: readonly MistakeRecord[],
  inputs: readonly MistakeInput[],
  nowIso: string = new Date().toISOString()
): MistakeRecord[] {
  if (inputs.length === 0) return [...existing];
  const map = new Map<string, MistakeRecord>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  for (const raw of inputs) {
    if (!raw.id || !raw.prompt || !Array.isArray(raw.options) || raw.options.length < 2) continue;
    const prev = map.get(raw.id);
    const safeOptions = raw.options.slice(0, 6).map((o) => stripRubyHtml(String(o)).slice(0, 240));
    const safeCorrect = Math.max(0, Math.min(safeOptions.length - 1, Math.round(raw.correctIndex)));
    const safePicked =
      typeof raw.lastPickedIndex === 'number' &&
      raw.lastPickedIndex >= 0 &&
      raw.lastPickedIndex < safeOptions.length
        ? Math.round(raw.lastPickedIndex)
        : undefined;

    map.set(raw.id, {
      id: raw.id.slice(0, 100),
      source: VALID_SOURCES.has(raw.source) ? raw.source : 'quiz',
      categoryLabel: stripRubyHtml(String(raw.categoryLabel || 'Latihan N2')).slice(0, 60),
      prompt: stripRubyHtml(String(raw.prompt)).slice(0, 400),
      options: safeOptions,
      correctIndex: safeCorrect,
      ...(safePicked !== undefined ? {lastPickedIndex: safePicked} : {}),
      explanation: stripRubyHtml(String(raw.explanation || '')).slice(0, 500),
      wrongCount: (prev?.wrongCount ?? 0) + 1,
      lastWrongAt: nowIso,
    });
  }

  return Array.from(map.values())
    .sort((a, b) => (a.lastWrongAt > b.lastWrongAt ? -1 : 1))
    .slice(0, MAX_MISTAKE_BANK);
}

export function resolveMistake(
  existing: readonly MistakeRecord[],
  id: string
): MistakeRecord[] {
  return existing.filter((m) => m.id !== id);
}

export function mergeMistakeBanks(
  current: readonly MistakeRecord[],
  incoming: readonly MistakeRecord[]
): MistakeRecord[] {
  const map = new Map<string, MistakeRecord>();
  for (const m of current) {
    map.set(m.id, m);
  }
  for (const inc of incoming) {
    const cur = map.get(inc.id);
    if (!cur) {
      map.set(inc.id, inc);
    } else {
      map.set(inc.id, {
        ...(inc.lastWrongAt > cur.lastWrongAt ? inc : cur),
        wrongCount: Math.max(cur.wrongCount, inc.wrongCount),
      });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => (a.lastWrongAt > b.lastWrongAt ? -1 : 1))
    .slice(0, MAX_MISTAKE_BANK);
}

export function sanitizeMistakeBank(raw: unknown): MistakeRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: MistakeRecord[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      !obj.id.trim() ||
      seen.has(obj.id) ||
      typeof obj.prompt !== 'string' ||
      !Array.isArray(obj.options) ||
      obj.options.length < 2
    ) {
      continue;
    }
    seen.add(obj.id);
    const options = obj.options
      .filter((o): o is string => typeof o === 'string')
      .slice(0, 6)
      .map((o) => stripRubyHtml(o).slice(0, 240));
    if (options.length < 2) continue;
    const correctIndex =
      typeof obj.correctIndex === 'number' && Number.isFinite(obj.correctIndex)
        ? Math.max(0, Math.min(options.length - 1, Math.round(obj.correctIndex)))
        : 0;
    const lastPickedIndex =
      typeof obj.lastPickedIndex === 'number' &&
      Number.isFinite(obj.lastPickedIndex) &&
      obj.lastPickedIndex >= 0 &&
      obj.lastPickedIndex < options.length
        ? Math.round(obj.lastPickedIndex)
        : undefined;

    out.push({
      id: obj.id.slice(0, 100),
      source: VALID_SOURCES.has(obj.source as MistakeSource)
        ? (obj.source as MistakeSource)
        : 'quiz',
      categoryLabel:
        typeof obj.categoryLabel === 'string'
          ? stripRubyHtml(obj.categoryLabel).slice(0, 60)
          : 'Latihan N2',
      prompt: stripRubyHtml(obj.prompt).slice(0, 400),
      options,
      correctIndex,
      ...(lastPickedIndex !== undefined ? {lastPickedIndex} : {}),
      explanation: typeof obj.explanation === 'string' ? stripRubyHtml(obj.explanation).slice(0, 500) : '',
      wrongCount:
        typeof obj.wrongCount === 'number' && Number.isFinite(obj.wrongCount)
          ? Math.max(1, Math.min(999, Math.round(obj.wrongCount)))
          : 1,
      lastWrongAt:
        typeof obj.lastWrongAt === 'string' && obj.lastWrongAt
          ? obj.lastWrongAt.slice(0, 40)
          : new Date().toISOString(),
    });
    if (out.length >= MAX_MISTAKE_BANK) break;
  }
  return out;
}

export function sanitizeCardNotes(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= MAX_CARD_NOTES) break;
    if (typeof v !== 'string') continue;
    const cleanedKey = k.trim().slice(0, 80);
    const cleanedVal = v.trim().slice(0, MAX_NOTE_LENGTH);
    if (cleanedKey && cleanedVal) {
      out[cleanedKey] = cleanedVal;
      count += 1;
    }
  }
  return out;
}
