import {KANJI_VOCAB, KOTOBA_LIST, DIAGNOSTIC_BANK} from '../src/data/index';

interface DuplicatePair {
  k: string;
  kanjiId: string;
  kanjiR: string;
  kotobaId: string;
  kotobaR: string;
  sameReading: boolean;
  kanjiExtras: string[];
  kotobaExtras: string[];
  diagRefsKanji: string[];
  diagRefsKotoba: string[];
}

const kanjiByWord = new Map(KANJI_VOCAB.map((item) => [item.k, item]));
const duplicates: DuplicatePair[] = [];

for (const w of KOTOBA_LIST) {
  const k = kanjiByWord.get(w.k);
  if (!k) continue;

  const kanjiExtras: string[] = [];
  if (k.breakdown) kanjiExtras.push('breakdown');

  const kotobaExtras: string[] = [];
  if (w.collocations?.length) kotobaExtras.push('collocations');
  if (w.ex2) kotobaExtras.push('ex2');
  if (w.syn) kotobaExtras.push('syn');
  if (w.reg) kotobaExtras.push('reg');

  duplicates.push({
    k: w.k,
    kanjiId: k.id,
    kanjiR: k.r,
    kotobaId: w.id,
    kotobaR: w.r,
    sameReading: k.r === w.r,
    kanjiExtras,
    kotobaExtras,
    diagRefsKanji: DIAGNOSTIC_BANK.filter((q) => q.tags?.includes(k.id)).map((q) => q.id),
    diagRefsKotoba: DIAGNOSTIC_BANK.filter((q) => q.tags?.includes(w.id)).map((q) => q.id),
  });
}

console.log(`Total duplicate headwords across KANJI_VOCAB and KOTOBA_LIST: ${duplicates.length}`);
for (const d of duplicates) {
  console.log(
    `- ${d.k} | KANJI=${d.kanjiId} (${d.kanjiR}) [${d.kanjiExtras.join(',') || '-'}] | KOTOBA=${d.kotobaId} (${d.kotobaR}) [${d.kotobaExtras.join(',') || '-'}] | sameR=${d.sameReading} | diagK=[${d.diagRefsKanji.join(',')}] diagW=[${d.diagRefsKotoba.join(',')}]`
  );
}
