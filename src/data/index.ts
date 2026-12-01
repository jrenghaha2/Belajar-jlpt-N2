import type {
  DiagnosticQuestion,
  GrammarKontrasGroup,
  KanjiVocabItem,
  KotobaItem,
} from '../types';
import kanjiVocabJson from './kanjiVocabData.json';
import kotobaJson from './kotobaData.json';
import diagnosticJson from './diagnosticData.json';
import kontrasJson from './kontrasData.json';
import {KANJI_VOCAB_EXTRA} from './kanjiVocabExtra';
import {KOTOBA_EXTRA} from './kotobaExtra';

interface RawKontrasGroup {
  id: string;
  title: string;
  desc: string;
  items: [string, string, string][];
  qs?: {q: string; opts: string[]; a: number; d: string}[];
  quiz?: {q: string; opts: string[]; a: number; d: string}[];
}

export const KANJI_VOCAB: KanjiVocabItem[] = [
  ...(kanjiVocabJson as KanjiVocabItem[]),
  ...KANJI_VOCAB_EXTRA,
].filter((item, idx, arr) => arr.findIndex((x) => x.k === item.k) === idx);

export const KOTOBA_LIST: KotobaItem[] = [
  ...(kotobaJson as KotobaItem[]),
  ...KOTOBA_EXTRA,
].filter((item, idx, arr) => arr.findIndex((x) => x.k === item.k) === idx);

export const DIAGNOSTIC_BANK: DiagnosticQuestion[] = diagnosticJson as DiagnosticQuestion[];
export const KONTRAS_GROUPS: GrammarKontrasGroup[] = (kontrasJson as unknown as RawKontrasGroup[]).map(
  (g) => ({
    id: g.id,
    title: g.title,
    desc: g.desc,
    items: g.items,
    quiz: g.quiz ?? g.qs ?? [],
  })
);

export {BUNPOU_LIST} from './bunpou';
export {KANJI_CHARS} from './kanjiChars';
export {ONOMATOPOEIA_LIST} from './onomatopoeia';
export {DOKKAI_PASSAGES} from './dokkai';
export {LISTENING_QUESTIONS} from './listening';
export {PRACTICE_QUESTIONS} from './practice';
