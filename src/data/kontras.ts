import type {GrammarKontrasGroup} from '../types';
import kontrasJson from './kontrasData.json';
import {EXTRA_KONTRAS_GROUPS} from './kontrasExtra';

interface RawKontrasGroup {
  id: string;
  title: string;
  desc: string;
  items: [string, string, string][];
  qs?: {q: string; opts: string[]; a: number; d: string}[];
  quiz?: {q: string; opts: string[]; a: number; d: string}[];
}

export const KONTRAS_GROUPS: GrammarKontrasGroup[] = [
  ...(kontrasJson as unknown as RawKontrasGroup[]).map((g) => ({
    id: g.id,
    title: g.title,
    desc: g.desc,
    items: g.items,
    quiz: g.quiz ?? g.qs ?? [],
  })),
  ...EXTRA_KONTRAS_GROUPS,
];
