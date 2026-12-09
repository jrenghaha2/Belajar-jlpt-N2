/**
 * Idempotent structural ruby fixer for Bagian 2:
 * Detects every <ruby>base<rt>rt</rt></ruby> in KANJI_VOCAB / KOTOBA_LIST
 * where rt === item.r while base !== cleanK, splits per kanji with okurigana
 * outside <ruby>, and records all fixes in reports/ruby-structural-fixes.csv.
 */
import fs from 'node:fs';
import path from 'node:path';
import {KANJI_VOCAB, KOTOBA_LIST} from '../src/data/index';
import {stripRubyHtml} from '../src/utils/ruby';

interface StructuralFixRule {
  from: string;
  to: string;
}

const STRUCTURAL_FIX_MAP: Record<string, StructuralFixRule> = {
  w101: {from: '<ruby>受<rt>うけいれる</rt></ruby>け入れた', to: '<ruby>受<rt>う</rt></ruby>け<ruby>入<rt>い</rt></ruby>れた'},
  w102: {from: '<ruby>引<rt>ひきうける</rt></ruby>き受けた', to: '<ruby>引<rt>ひ</rt></ruby>き<ruby>受<rt>う</rt></ruby>けた'},
  w103: {from: '<ruby>取<rt>とりいれる</rt></ruby>り入れた', to: '<ruby>取<rt>と</rt></ruby>り<ruby>入<rt>い</rt></ruby>れた'},
  w104: {from: '<ruby>取<rt>とりけす</rt></ruby>り消した', to: '<ruby>取<rt>と</rt></ruby>り<ruby>消<rt>け</rt></ruby>した'},
  w105: {from: '<ruby>取<rt>とりもどす</rt></ruby>り戻す', to: '<ruby>取<rt>と</rt></ruby>り<ruby>戻<rt>もど</rt></ruby>す'},
  w108: {from: '<ruby>追<rt>おいこす</rt></ruby>い越されて', to: '<ruby>追<rt>お</rt></ruby>い<ruby>越<rt>こ</rt></ruby>されて'},
  w109: {from: '<ruby>打<rt>うちあわせる</rt></ruby>ち合わせた', to: '<ruby>打<rt>う</rt></ruby>ち<ruby>合<rt>あ</rt></ruby>わせた'},
  w110: {from: '<ruby>打<rt>うちきる</rt></ruby>ち切られた', to: '<ruby>打<rt>う</rt></ruby>ち<ruby>切<rt>き</rt></ruby>られた'},
  w111: {from: '<ruby>割<rt>わりこむ</rt></ruby>り込む', to: '<ruby>割<rt>わ</rt></ruby>り<ruby>込<rt>こ</rt></ruby>む'},
  w113: {from: '<ruby>差<rt>さしつかえる</rt></ruby>し支える', to: '<ruby>差<rt>さ</rt></ruby>し<ruby>支<rt>つか</rt></ruby>える'},
  w114: {from: '<ruby>差<rt>さしだす</rt></ruby>し出した', to: '<ruby>差<rt>さ</rt></ruby>し<ruby>出<rt>だ</rt></ruby>した'},
  w119: {from: '<ruby>思<rt>おもいこむ</rt></ruby>い込んでいた', to: '<ruby>思<rt>おも</rt></ruby>い<ruby>込<rt>こ</rt></ruby>んでいた'},
  w120: {from: '<ruby>思<rt>おもいうかぶ</rt></ruby>い<ruby>浮<rt>う</rt></ruby>かんだ', to: '<ruby>思<rt>おも</rt></ruby>い<ruby>浮<rt>う</rt></ruby>かんだ'},
  w121: {from: '<ruby>成<rt>なりたつ</rt></ruby>り立たない', to: '<ruby>成<rt>な</rt></ruby>り<ruby>立<rt>た</rt></ruby>たない'},
  w122: {from: '<ruby>乗<rt>のりこえる</rt></ruby>り越えた', to: '<ruby>乗<rt>の</rt></ruby>り<ruby>越<rt>こ</rt></ruby>えた'},
  w123: {from: '<ruby>乗<rt>のりかえる</rt></ruby>り換えて', to: '<ruby>乗<rt>の</rt></ruby>り<ruby>換<rt>か</rt></ruby>えて'},
  w126: {from: '<ruby>付<rt>つきあう</rt></ruby>き合っている', to: '<ruby>付<rt>つ</rt></ruby>き<ruby>合<rt>あ</rt></ruby>っている'},
  w128: {from: '<ruby>引<rt>ひきだす</rt></ruby>き出した', to: '<ruby>引<rt>ひ</rt></ruby>き<ruby>出<rt>だ</rt></ruby>した'},
  w129: {from: '<ruby>引<rt>ひきおこす</rt></ruby>き起こした', to: '<ruby>引<rt>ひ</rt></ruby>き<ruby>起<rt>お</rt></ruby>こした'},
  w130: {from: '<ruby>引<rt>ひきさげる</rt></ruby>き下げた', to: '<ruby>引<rt>ひ</rt></ruby>き<ruby>下<rt>さ</rt></ruby>げた'},
  w131: {from: '<ruby>引<rt>ひきあげる</rt></ruby>き上げられる', to: '<ruby>引<rt>ひ</rt></ruby>き<ruby>上<rt>あ</rt></ruby>げられる'},
  w132: {from: '<ruby>切<rt>きりかえる</rt></ruby>り替えよう', to: '<ruby>切<rt>き</rt></ruby>り<ruby>替<rt>か</rt></ruby>えよう'},
  w133: {from: '<ruby>振<rt>ふりかえる</rt></ruby>り返って', to: '<ruby>振<rt>ふ</rt></ruby>り<ruby>返<rt>かえ</rt></ruby>って'},
  w134: {from: '<ruby>申<rt>もうしこむ</rt></ruby>し込んだ', to: '<ruby>申<rt>もう</rt></ruby>し<ruby>込<rt>こ</rt></ruby>んだ'},
  w135: {from: '<ruby>申<rt>もうしでる</rt></ruby>し出た', to: '<ruby>申<rt>もう</rt></ruby>し<ruby>出<rt>で</rt></ruby>た'},
  w327: {from: '<ruby>案<rt>あんのじょう</rt></ruby>の定', to: '<ruby>案<rt>あん</rt></ruby>の<ruby>定<rt>じょう</rt></ruby>'},
  w353: {from: '<ruby>取<rt>とりくみ</rt></ruby>り組み', to: '<ruby>取<rt>と</rt></ruby>り<ruby>組<rt>く</rt></ruby>み'},
  w378: {from: '<ruby>行<rt>いきちがい</rt></ruby>き<ruby>違<rt>ちが</rt></ruby>い', to: '<ruby>行<rt>い</rt></ruby>き<ruby>違<rt>ちが</rt></ruby>い'},
};

function csvEscape(s: string): string {
  return `"${s.replace(/"/g, '""')}"`;
}

function main() {
  const re = /<ruby>([^<]+)<rt>([^<]+)<\/rt><\/ruby>/g;
  const detected: Array<{id: string; field: string; sebelum: string; sesudah: string}> = [];

  for (const list of [KANJI_VOCAB, KOTOBA_LIST]) {
    for (const item of list) {
      const cleanK = item.k.replace(/[〜～]/g, '');
      const fields: Array<['exRuby' | 'ex2Ruby', string | undefined]> = [
        ['exRuby', item.exRuby],
        ['ex2Ruby', 'ex2Ruby' in item ? item.ex2Ruby : undefined],
      ];
      for (const [field, val] of fields) {
        if (!val) continue;
        let matched = false;
        for (const m of val.matchAll(re)) {
          if (m[2] === item.r && m[1] !== cleanK) {
            matched = true;
            break;
          }
        }
        if (!matched) continue;
        const rule = STRUCTURAL_FIX_MAP[item.id];
        if (!rule) {
          throw new Error(`No structural fix rule defined for ${item.id} (${item.k}): ${val}`);
        }
        if (!val.includes(rule.from)) {
          throw new Error(`Expected snippet "${rule.from}" not found in ${item.id}: ${val}`);
        }
        const sesudah = val.replace(rule.from, rule.to);
        if (stripRubyHtml(val) !== stripRubyHtml(sesudah)) {
          throw new Error(`Plain text changed for ${item.id}: ${stripRubyHtml(val)} !== ${stripRubyHtml(sesudah)}`);
        }
        detected.push({id: item.id, field, sebelum: val, sesudah});
      }
    }
  }

  console.log(`Detected ${detected.length} structural ruby defects.`);
  if (detected.length === 0) {
    console.log('Already clean (idempotent no-op).');
    return;
  }

  const targetPath = path.resolve(process.cwd(), 'src/data/kotobaExtra.ts');
  let src = fs.readFileSync(targetPath, 'utf8');
  let applied = 0;

  for (const row of detected) {
    if (!src.includes(row.sebelum)) {
      throw new Error(`Could not locate exact exRuby for ${row.id} in ${targetPath}`);
    }
    src = src.replace(row.sebelum, row.sesudah);
    applied += 1;
  }

  fs.writeFileSync(targetPath, src, 'utf8');

  const reportsDir = path.resolve(process.cwd(), 'reports');
  fs.mkdirSync(reportsDir, {recursive: true});
  const csvLines = [
    'id,field,sebelum,sesudah',
    ...detected.map((r) => [r.id, r.field, r.sebelum, r.sesudah].map(csvEscape).join(',')),
  ];
  fs.writeFileSync(path.join(reportsDir, 'ruby-structural-fixes.csv'), csvLines.join('\n') + '\n', 'utf8');
  console.log(`Applied ${applied} fixes to src/data/kotobaExtra.ts and wrote reports/ruby-structural-fixes.csv.`);
}

main();
