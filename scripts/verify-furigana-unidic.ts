/**
 * Independent sentence-level verification & fix using Lindera + UniDic.
 * - Compares ruby-derived sentence readings against Lindera/UniDic (independent Rust/WASM
 *   tokenizer + NINJAL UniDic dictionary, separate from kuromoji IPAdic).
 * - Computes exact per-row differing segments (never generic placeholder text).
 * - Verifies every planned fix against actual data (throws if neither old nor new form exists,
 *   and marks 'sudah_diperbaiki' ONLY when actual data contains the corrected form and not the old form).
 * - Writes reports/furigana-verification.csv with columns:
 *   id,field,kalimat,bacaan_ruby,bacaan_analyzer2,segmen_berbeda,keputusan,bacaan_final
 */
import fs from 'node:fs';
import path from 'node:path';
import * as lindera from 'lindera-wasm-unidic-nodejs';
import {
  KANJI_VOCAB,
  KOTOBA_LIST,
  BUNPOU_LIST,
  ONOMATOPOEIA_LIST,
  DOKKAI_PASSAGES,
  LISTENING_QUESTIONS,
} from '../src/data/index';
import {stripRubyHtml} from '../src/utils/ruby';

const builder = new lindera.TokenizerBuilder();
builder.setDictionary('embedded://unidic');
builder.setMode('normal');
const tokenizer = builder.build();

function kataToHira(s: string): string {
  return s.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function rubyToReading(html: string): string {
  return html.replace(/<ruby>[^<]+<rt>([^<]+)<\/rt><\/ruby>/g, '$1');
}

function unidicToReading(plain: string): string {
  const tokens = tokenizer.tokenize(plain);
  let out = '';
  for (const t of tokens) {
    if (/[\u4e00-\u9faf\u3005]/.test(t.surface)) {
      const pron = t.details?.[9];
      if (pron && pron !== '*') {
        out += kataToHira(pron);
      } else {
        out += t.surface;
      }
    } else {
      out += t.surface;
    }
  }
  return out;
}

function toPhonetic(s: string): string {
  return kataToHira(s)
    .replace(/([おこそとのほもよろごぞどぼぽょ])[うお]/g, '$1ー')
    .replace(/([えけせてねへめれげぜでべぺ])[いえ]/g, '$1ー')
    .replace(/([あかさたなはまやらわがざだばぱゃ])あ/g, '$1ー')
    .replace(/([うくすつぬふむゆるぐずづぶぷゅ])う/g, '$1ー')
    .replace(/([いきしちにひみりぎじぢびぴ])い/g, '$1ー')
    .replace(/([おこそとのほもよろごぞどぼぽょ])[うお]/g, '$1ー')
    .replace(/いう/g, 'ゆー')
    .replace(/づ/g, 'ず')
    .replace(/ぢ/g, 'じ')
    .replace(/[0-9０-９,、。・「」『』（）()〜～\s！？!?：:…%％]/g, '');
}

/**
 * Aligns ruby chunks against UniDic tokens along the shared plain text so each
 * differing word/span is isolated precisely (never a whole paragraph slice).
 */
function findTokenDiffSegments(html: string, plain: string): string {
  const tokens = tokenizer.tokenize(plain);
  interface Span {
    start: number;
    end: number;
    surface: string;
    reading: string;
  }

  // Build ruby spans with plain-text offsets
  const rubySpans: Span[] = [];
  let p = 0;
  let i = 0;
  while (i < html.length) {
    if (html.startsWith('<ruby>', i)) {
      const close = html.indexOf('</ruby>', i);
      const chunk = html.slice(i, close + 7);
      const m = chunk.match(/^<ruby>([^<]+)<rt>([^<]+)<\/rt><\/ruby>$/);
      if (m) {
        rubySpans.push({start: p, end: p + m[1].length, surface: m[1], reading: m[2]});
        p += m[1].length;
      }
      i = close + 7;
    } else {
      rubySpans.push({start: p, end: p + 1, surface: html[i], reading: html[i]});
      p += 1;
      i += 1;
    }
  }

  // Build UniDic spans with plain-text offsets
  const uniSpans: Span[] = [];
  let up = 0;
  for (const t of tokens) {
    const pron = /[\u4e00-\u9faf\u3005]/.test(t.surface) && t.details?.[9] && t.details[9] !== '*'
      ? kataToHira(t.details[9])
      : t.surface;
    uniSpans.push({start: up, end: up + t.surface.length, surface: t.surface, reading: pron});
    up += t.surface.length;
  }

  // Merge into minimal aligned segments where start/end boundaries coincide
  const diffs: string[] = [];
  let ri = 0;
  let ui = 0;
  while (ri < rubySpans.length && ui < uniSpans.length) {
    let rEnd = rubySpans[ri].end;
    let uEnd = uniSpans[ui].end;
    let rSurf = rubySpans[ri].surface;
    let rRead = rubySpans[ri].reading;
    let uRead = uniSpans[ui].reading;
    ri++;
    ui++;
    while (rEnd !== uEnd) {
      if (rEnd < uEnd && ri < rubySpans.length) {
        rEnd = rubySpans[ri].end;
        rSurf += rubySpans[ri].surface;
        rRead += rubySpans[ri].reading;
        ri++;
      } else if (uEnd < rEnd && ui < uniSpans.length) {
        uEnd = uniSpans[ui].end;
        uRead += uniSpans[ui].reading;
        ui++;
      } else {
        break;
      }
    }
    if (toPhonetic(rRead) !== toPhonetic(uRead)) {
      diffs.push(`${rSurf}(${rRead} vs ${uRead})`);
    }
  }

  return diffs.join('; ');
}

interface VerifiedFix {
  from: string;
  to: string;
  reason: string;
}

// Verified genuine reading errors (47 entries, 51 individual corrections)
const VERIFIED_FIXES: Record<string, VerifiedFix[]> = {
  // KANJI_VOCAB (26 entries)
  'k10:exRuby': [{from: '<ruby>検討<rt>けんとう</rt></ruby><ruby>中<rt>なか</rt></ruby>', to: '<ruby>検討中<rt>けんとうちゅう</rt></ruby>', reason: 'Sufiks aksi berlangsung 〜中 dibaca ちゅう, bukan なか'}],
  'k32:exRuby': [{from: '<ruby>交渉<rt>こうしょう</rt></ruby><ruby>中<rt>なか</rt></ruby>', to: '<ruby>交渉中<rt>こうしょうちゅう</rt></ruby>', reason: 'Sufiks aksi berlangsung 〜中 dibaca ちゅう, bukan なか'}],
  'k37:exRuby': [{from: '<ruby>少<rt>すく</rt></ruby>しずつ', to: '<ruby>少<rt>すこ</rt></ruby>しずつ', reason: '少し dibaca すこし, bukan すくし'}],
  'k54:exRuby': [{from: '<ruby>下<rt>した</rt></ruby>した', to: '<ruby>下<rt>くだ</rt></ruby>した', reason: '診断を下す dibaca くだす, bukan したす'}],
  'k88:exRuby': [{from: '<ruby>上<rt>うえ</rt></ruby>げた', to: '<ruby>上<rt>あ</rt></ruby>げた', reason: '成果を上げる dibaca あげる, bukan うえげる'}],
  'k126:exRuby': [{from: '<ruby>遅<rt>おそ</rt></ruby>れた', to: '<ruby>遅<rt>おく</rt></ruby>れた', reason: '遅れる dibaca おくれる, bukan おそれる'}],
  'k150:exRuby': [
    {from: '<ruby>少<rt>すく</rt></ruby>し', to: '<ruby>少<rt>すこ</rt></ruby>し', reason: '少し dibaca すこし'},
    {from: '<ruby>上<rt>うえ</rt></ruby>がった', to: '<ruby>上<rt>あ</rt></ruby>がった', reason: '上がる dibaca あがる'},
  ],
  'k183:exRuby': [{from: '<ruby>下<rt>した</rt></ruby>ろした', to: '<ruby>下<rt>お</rt></ruby>ろした', reason: 'お金を下ろす dibaca おろす, bukan したろす'}],
  'k185:exRuby': [{from: '<ruby>少<rt>すく</rt></ruby>し', to: '<ruby>少<rt>すこ</rt></ruby>し', reason: '少し dibaca すこし, bukan すくし'}],
  'k187:exRuby': [{from: '<ruby>支払<rt>しはらい</rt></ruby>った', to: '<ruby>支払<rt>しはら</rt></ruby>った', reason: '支払った dibaca しはらった (okurigana い ganda)'}],
  'k191:exRuby': [{from: '<ruby>上<rt>うえ</rt></ruby>がった', to: '<ruby>上<rt>あ</rt></ruby>がった', reason: '上がる dibaca あがる, bukan うえがる'}],
  'k216:exRuby': [{from: '<ruby>少<rt>すく</rt></ruby>し', to: '<ruby>少<rt>すこ</rt></ruby>し', reason: '少し dibaca すこし, bukan すくし'}],
  'k218:exRuby': [{from: '<ruby>上<rt>うえ</rt></ruby>がっている', to: '<ruby>上<rt>あ</rt></ruby>がっている', reason: '上がる dibaca あがる, bukan うえがる'}],
  'k227:exRuby': [{from: '<ruby>大勢<rt>たいせい</rt></ruby>', to: '<ruby>大勢<rt>おおぜい</rt></ruby>', reason: '観客が大勢集まった = おおぜい (banyak orang), bukan たいせい'}],
  'k265:exRuby': [{from: '<ruby>遅<rt>おそ</rt></ruby>れた', to: '<ruby>遅<rt>おく</rt></ruby>れた', reason: '遅れる dibaca おくれる, bukan おそれる'}],
  'k342:exRuby': [{from: '<ruby>上<rt>うえ</rt></ruby>がり', to: '<ruby>上<rt>あ</rt></ruby>がり', reason: '上がる dibaca あがる, bukan うえがる'}],
  'k353:exRuby': [{from: '<ruby>上<rt>うえ</rt></ruby>がった', to: '<ruby>上<rt>あ</rt></ruby>がった', reason: '上がる dibaca あがる, bukan うえがる'}],
  'k412:exRuby': [{from: '<ruby>上<rt>うえ</rt></ruby>がった', to: '<ruby>上<rt>あ</rt></ruby>がった', reason: '上がる dibaca あがる, bukan うえがる'}],
  'k425:exRuby': [{from: '<ruby>話<rt>はなし</rt></ruby>す', to: '<ruby>話<rt>はな</rt></ruby>す', reason: '話す dibaca はなす (okurigana し ganda)'}],
  'k433:exRuby': [{from: '<ruby>再生<rt>さいせい</rt></ruby><ruby>紙<rt>かみ</rt></ruby>', to: '<ruby>再生紙<rt>さいせいし</rt></ruby>', reason: '再生紙 dibaca さいせいし, bukan さいせいかみ'}],
  'k452:exRuby': [{from: '<ruby>少<rt>すく</rt></ruby>し', to: '<ruby>少<rt>すこ</rt></ruby>し', reason: '少し dibaca すこし, bukan すくし'}],
  'k471:exRuby': [{from: '<ruby>執筆<rt>しっぴつ</rt></ruby><ruby>中<rt>なか</rt></ruby>', to: '<ruby>執筆中<rt>しっぴつちゅう</rt></ruby>', reason: 'Sufiks aksi berlangsung 〜中 dibaca ちゅう, bukan なか'}],
  'k475:exRuby': [{from: '<ruby>話<rt>はなし</rt></ruby>す', to: '<ruby>話<rt>はな</rt></ruby>す', reason: '話す dibaca はなす (okurigana し ganda)'}],
  'k546:exRuby': [{from: '<ruby>支払<rt>しはらい</rt></ruby>い', to: '<ruby>支払<rt>しはら</rt></ruby>い', reason: '支払い dibaca しはらい (okurigana い ganda)'}],
  'k574:exRuby': [{from: '<ruby>話<rt>はなし</rt></ruby>しかけた', to: '<ruby>話<rt>はな</rt></ruby>しかけた', reason: '話しかける dibaca はなしかける (okurigana し ganda)'}],
  'k591:exRuby': [{from: '<ruby>話<rt>はなし</rt></ruby>した', to: '<ruby>話<rt>はな</rt></ruby>した', reason: '話した dibaca はなした (okurigana し ganda)'}],

  // KOTOBA_LIST (8 entries)
  'w7:ex2Ruby': [{from: '<ruby>方<rt>かた</rt></ruby>がいい', to: '<ruby>方<rt>ほう</rt></ruby>がいい', reason: '〜た方がいい dibaca ほうがいい, bukan かたがいい'}],
  'w27:ex2Ruby': [{from: '<ruby>話<rt>はなし</rt></ruby>した', to: '<ruby>話<rt>はな</rt></ruby>した', reason: '話した dibaca はなした (okurigana し ganda)'}],
  'w59:exRuby': [{from: '<ruby>話<rt>はなし</rt></ruby>して', to: '<ruby>話<rt>はな</rt></ruby>して', reason: '話して dibaca はなして (okurigana し ganda)'}],
  'w74:ex2Ruby': [{from: '<ruby>話<rt>はなし</rt></ruby>す', to: '<ruby>話<rt>はな</rt></ruby>す', reason: '話す dibaca はなす (okurigana し ganda)'}],
  'w98:ex2Ruby': [{from: '<ruby>話<rt>はなし</rt></ruby>すな', to: '<ruby>話<rt>はな</rt></ruby>すな', reason: '話すな dibaca はなすな (okurigana し ganda)'}],
  'w177:exRuby': [{from: '<ruby>川<rt>がわ</rt></ruby>の', to: '<ruby>川<rt>かわ</rt></ruby>の', reason: '川 berdiri sendiri dibaca かわ, bukan がわ'}],
  'w258:exRuby': [{from: '<ruby>品<rt>しな</rt></ruby><ruby>揃<rt>そろ</rt></ruby>え', to: '<ruby>品<rt>しな</rt></ruby><ruby>揃<rt>ぞろ</rt></ruby>え', reason: '品揃え mengalami rendaku: しなぞろえ'}],
  'w289:exRuby': [{from: '<ruby>降<rt>お</rt></ruby>りそうだ', to: '<ruby>降<rt>ふ</rt></ruby>りそうだ', reason: '雨が降る dibaca ふる, bukan おりる'}],

  // BUNPOU_LIST (1 entry)
  'p112:ex': [{from: '<ruby>大<rt>おお</rt></ruby>した', to: '<ruby>大<rt>たい</rt></ruby>した', reason: '大した怪我ではない dibaca たいした, bukan おおした'}],

  // DOKKAI_PASSAGES (11 entries, 15 fixes)
  'r7:paras[0]': [{from: '<ruby>今週中<rt>こんしゅうちゅう</rt></ruby>', to: '<ruby>今週中<rt>こんしゅうじゅう</rt></ruby>', reason: 'Batas rentang waktu 今週中 dibaca こんしゅうじゅう'}],
  'r9:paras[0]': [
    {from: '3<ruby>日以内<rt>みっかいない</rt></ruby>', to: '<ruby>3日以内<rt>みっかいない</rt></ruby>', reason: 'Angka 3 masuk ruby agar tidak terbaca ganda 3みっかいない'},
    {from: '4<ruby>日目<rt>よっかめ</rt></ruby>', to: '<ruby>4日目<rt>よっかめ</rt></ruby>', reason: 'Angka 4 masuk ruby agar tidak terbaca ganda 4よっかめ'},
  ],
  'r11:paras[0]': [{from: '24<ruby>日<rt>にち</rt></ruby>', to: '<ruby>24日<rt>にじゅうよっか</rt></ruby>', reason: 'Tanggal 24 dibaca にじゅうよっか, bukan にじゅうよんにち'}],
  'r14:paras[1]': [{from: '3<ruby>日後<rt>にちご</rt></ruby>', to: '<ruby>3日後<rt>みっかご</rt></ruby>', reason: '3日後 dibaca みっかご, bukan 3にちご'}],
  'r15:paras[0]': [{from: '<ruby>緑化<rt>りょくか</rt></ruby>', to: '<ruby>緑化<rt>りょっか</rt></ruby>', reason: '都市緑化 dibaca りょっか (sokuon baku)'}],
  'r20:paras[3]': [{from: '<ruby>区分<rt>くぶん</rt></ruby>け', to: '<ruby>区分<rt>くわ</rt></ruby>け', reason: '区分け dibaca くわけ, bukan くぶんけ'}],
  'r20:paras[4]': [{from: '<ruby>集<rt>あつ</rt></ruby>える', to: '<ruby>集<rt>つど</rt></ruby>える', reason: '集える (potensial 集う) dibaca つどえる, bukan あつえる'}],
  'r21:paras[3]': [
    {from: '<ruby>不足分<rt>ぶそくぶん</rt></ruby>', to: '<ruby>不足分<rt>ふそくぶん</rt></ruby>', reason: 'Setelah partikel の (平日の不足分) tidak rendaku: ふそくぶん'},
    {from: '15<ruby>分<rt>ぷん</rt></ruby>', to: '15<ruby>分<rt>ふん</rt></ruby>', reason: '15分 dibaca じゅうごふん, bukan ぷん'},
  ],
  'r28:paras[0]': [{from: '20<ruby>日<rt>にち</rt></ruby>', to: '<ruby>20日<rt>はつか</rt></ruby>', reason: 'Tanggal 20 dibaca はつか, bukan にじゅうにち'}],
  'r30:paras[0]': [
    {from: '5<ruby>日前<rt>いつかまえ</rt></ruby>', to: '<ruby>5日前<rt>いつかまえ</rt></ruby>', reason: 'Angka 5 masuk ruby agar tidak terbaca ganda 5いつかまえ'},
    {from: '1<ruby>人<rt>ひとり</rt></ruby>', to: '<ruby>1人<rt>ひとり</rt></ruby>', reason: 'Angka 1 masuk ruby agar tidak terbaca ganda 1ひとり'},
  ],
  'r34:paras[0]': [{from: '<ruby>新<rt>あたら</rt></ruby>たな', to: '<ruby>新<rt>あら</rt></ruby>たな', reason: '新たな dibaca あらたな, bukan あたらたな'}],

  // LISTENING_QUESTIONS (1 entry)
  'ls_k3:lines[3].ruby': [{from: '<ruby>今週中<rt>こんしゅうちゅう</rt></ruby>', to: '<ruby>今週中<rt>こんしゅうじゅう</rt></ruby>', reason: 'Batas rentang waktu 今週中 dibaca こんしゅうじゅう'}],
};

function csvEscape(s: string): string {
  return `"${s.replace(/"/g, '""')}"`;
}

function applyFixesToString(
  key: string,
  value: string
): {next: string; applied: number; alreadyVerified: boolean} {
  const fixes = VERIFIED_FIXES[key];
  if (!fixes) return {next: value, applied: 0, alreadyVerified: false};
  let next = value;
  let applied = 0;
  let allAlreadyPresent = true;
  for (const f of fixes) {
    if (stripRubyHtml(f.from) !== stripRubyHtml(f.to)) {
      throw new Error(`Plain text changed in VERIFIED_FIXES[${key}]: ${f.from} -> ${f.to}`);
    }
    if (next.includes(f.from)) {
      next = next.replace(f.from, f.to);
      applied += 1;
      allAlreadyPresent = false;
    } else if (next.includes(f.to)) {
      // Verified: corrected snippet is present and wrong snippet is absent
    } else {
      throw new Error(
        `VERIFIED_FIXES[${key}] did not match data! Neither from="${f.from}" nor to="${f.to}" found in "${value}"`
      );
    }
  }
  if (stripRubyHtml(value) !== stripRubyHtml(next)) {
    throw new Error(`Plain text diverged on ${key}`);
  }
  return {next, applied, alreadyVerified: applied === 0 && allAlreadyPresent};
}

function patchJsonFile(relPath: string, fields: string[]): number {
  const full = path.resolve(process.cwd(), relPath);
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  let count = 0;
  for (const item of data) {
    for (const f of fields) {
      if (typeof item[f] === 'string') {
        const res = applyFixesToString(`${item.id}:${f}`, item[f]);
        if (res.next !== item[f]) {
          item[f] = res.next;
          count += res.applied;
        }
      } else if (Array.isArray(item[f])) {
        for (let i = 0; i < item[f].length; i++) {
          if (typeof item[f][i] === 'string') {
            const res = applyFixesToString(`${item.id}:${f}[${i}]`, item[f][i]);
            if (res.next !== item[f][i]) {
              item[f][i] = res.next;
              count += res.applied;
            }
          }
        }
      }
    }
  }
  if (count > 0) fs.writeFileSync(full, JSON.stringify(data), 'utf8');
  return count;
}

function patchTsByReplacement(relPath: string, keys: string[]): number {
  const full = path.resolve(process.cwd(), relPath);
  let src = fs.readFileSync(full, 'utf8');
  let count = 0;
  for (const key of keys) {
    const fixes = VERIFIED_FIXES[key];
    if (!fixes) continue;
    for (const f of fixes) {
      if (src.includes(f.from)) {
        src = src.replace(f.from, f.to);
        count += 1;
      }
    }
  }
  if (count > 0) fs.writeFileSync(full, src, 'utf8');
  return count;
}

function main() {
  interface SentenceItem {
    ds: string;
    id: string;
    field: string;
    html: string;
  }

  const all: SentenceItem[] = [
    ...KANJI_VOCAB.map((x) => ({ds: 'KANJI_VOCAB', id: x.id, field: 'exRuby', html: x.exRuby})),
    ...KOTOBA_LIST.flatMap((x) => [
      {ds: 'KOTOBA_LIST', id: x.id, field: 'exRuby', html: x.exRuby},
      ...(x.ex2Ruby ? [{ds: 'KOTOBA_LIST', id: x.id, field: 'ex2Ruby', html: x.ex2Ruby}] : []),
    ]),
    ...BUNPOU_LIST.flatMap((x) => [
      {ds: 'BUNPOU_LIST', id: x.id, field: 'ex', html: x.ex},
      ...(x.ex2 ? [{ds: 'BUNPOU_LIST', id: x.id, field: 'ex2', html: x.ex2}] : []),
    ]),
    ...ONOMATOPOEIA_LIST.map((x) => ({ds: 'ONOMATOPOEIA', id: x.id, field: 'exRuby', html: x.exRuby})),
    ...DOKKAI_PASSAGES.flatMap((p) => [
      ...p.paras.map((t, i) => ({ds: 'DOKKAI', id: p.id, field: `paras[${i}]`, html: t})),
      ...(p.parasB || []).map((t, i) => ({ds: 'DOKKAI', id: p.id, field: `parasB[${i}]`, html: t})),
    ]),
    ...LISTENING_QUESTIONS.flatMap((q) =>
      q.lines.map((l, i) => ({ds: 'LISTENING', id: q.id, field: `lines[${i}].ruby`, html: l.ruby}))
    ),
  ];

  const verificationRows: string[] = [
    'id,field,kalimat,bacaan_ruby,bacaan_analyzer2,segmen_berbeda,keputusan,bacaan_final',
  ];
  let totalDiffs = 0;
  let totalWrong = 0;
  let totalVerifiedFixed = 0;

  for (const it of all) {
    const key = `${it.id}:${it.field}`;
    const plain = stripRubyHtml(it.html);
    const r1 = rubyToReading(it.html);
    const r2 = unidicToReading(plain);
    const tokenDiff = findTokenDiffSegments(it.html, plain);
    const hasPhoneticDiff = toPhonetic(r1) !== toPhonetic(r2) && tokenDiff.length > 0;
    const fixRules = VERIFIED_FIXES[key];

    if (!hasPhoneticDiff && !fixRules) continue;
    totalDiffs += 1;

    let finalHtml = it.html;
    let keputusan = 'pertahankan_ruby (variasi kamus UniDic: にっぽん/わたくし/あす/なん/non-rendaku)';
    const segParts: string[] = [];

    if (fixRules) {
      // Throws if data does not genuinely contain either f.from or f.to
      const res = applyFixesToString(key, it.html);
      finalHtml = res.next;
      const fixDiffSummary = fixRules
        .map((f) => `${stripRubyHtml(f.to)}(${rubyToReading(f.from)} → ${rubyToReading(f.to)})`)
        .join('; ');
      segParts.push(fixDiffSummary);
      if (res.applied > 0) {
        totalWrong += 1;
        keputusan = `perbaiki (${fixRules.map((f) => f.reason).join('; ')})`;
      } else if (res.alreadyVerified) {
        totalVerifiedFixed += 1;
        keputusan = `sudah_diperbaiki (${fixRules.map((f) => f.reason).join('; ')})`;
      }
    }

    if (hasPhoneticDiff && tokenDiff) {
      segParts.push(tokenDiff);
    }

    const rFinal = rubyToReading(finalHtml);
    const seg = segParts.join(' | ');
    verificationRows.push(
      [it.id, it.field, plain, r1, r2, seg, keputusan, rFinal].map(csvEscape).join(',')
    );
  }

  // Apply fixes across data files (idempotent!)
  const c1 = patchJsonFile('src/data/kanjiVocabData.json', ['exRuby']);
  const c2 = patchJsonFile('src/data/kotobaData.json', ['exRuby', 'ex2Ruby']);
  const c3 = patchTsByReplacement('src/data/kotobaExtra.ts', ['w177:exRuby', 'w258:exRuby', 'w289:exRuby']);
  const c4 = patchTsByReplacement('src/data/bunpouExtra.ts', ['p112:ex']);
  const c5 = patchTsByReplacement('src/data/dokkai.ts', [
    'r7:paras[0]',
    'r9:paras[0]',
    'r11:paras[0]',
    'r14:paras[1]',
    'r15:paras[0]',
    'r20:paras[3]',
    'r20:paras[4]',
    'r21:paras[3]',
    'r28:paras[0]',
    'r30:paras[0]',
    'r34:paras[0]',
  ]);
  const c6 = patchTsByReplacement('src/data/listening.ts', ['ls_k3:lines[3].ruby']);
  const totalFixed = c1 + c2 + c3 + c4 + c5 + c6;

  const reportPath = path.resolve(process.cwd(), 'reports/furigana-verification.csv');
  fs.mkdirSync(path.dirname(reportPath), {recursive: true});
  fs.writeFileSync(reportPath, verificationRows.join('\n') + '\n', 'utf8');

  console.log(
    `Verified ${all.length} sentences | reportRows=${totalDiffs} | newlyFixed=${totalWrong} | verifiedAlreadyFixed=${totalVerifiedFixed} | individualFixesApplied=${totalFixed}`
  );
}

main();
