import type {KanjiVocabItem, KotobaItem} from '../types';
import kanjiVocabJson from './kanjiVocabData.json';
import kotobaJson from './kotobaData.json';
import collocationsRubyJson from './collocationsRubyData.json';
import {KANJI_VOCAB_EXTRA} from './kanjiVocabExtra';
import {KOTOBA_EXTRA} from './kotobaExtra';

const COLLOCATIONS_RUBY_MAP = collocationsRubyJson as Record<string, string[]>;

export const KANJI_VOCAB: KanjiVocabItem[] = [
  ...(kanjiVocabJson as KanjiVocabItem[]),
  ...KANJI_VOCAB_EXTRA,
]
  .filter((item, idx, arr) => arr.findIndex((x) => x.k === item.k) === idx)
  .map((item) =>
    COLLOCATIONS_RUBY_MAP[item.id]
      ? {...item, collocationsRuby: COLLOCATIONS_RUBY_MAP[item.id]}
      : item
  );

export const KOTOBA_LIST: KotobaItem[] = [
  ...(kotobaJson as KotobaItem[]),
  ...KOTOBA_EXTRA,
]
  .filter((item, idx, arr) => arr.findIndex((x) => x.k === item.k) === idx)
  .map((item) =>
    COLLOCATIONS_RUBY_MAP[item.id]
      ? {...item, collocationsRuby: COLLOCATIONS_RUBY_MAP[item.id]}
      : item
  );
