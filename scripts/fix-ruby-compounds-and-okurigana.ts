/**
 * Idempotent fixer for Bagian 3:
 * 1) Fixes all non-number half-annotated kanji compounds (unannotated kanji adjacent to <ruby>).
 * 2) Moves hiragana okurigana outside <ruby> across all 22 hiragana-in-base rubies
 *    (and unwraps pure-hiragana <ruby>じっくり<rt>じっくり</rt></ruby>).
 * Preserves stripRubyHtml(before) === stripRubyHtml(after) strictly.
 */
import fs from 'node:fs';
import path from 'node:path';
import {stripRubyHtml} from '../src/utils/ruby';

interface Replacement {
  from: string;
  to: string;
  category: 'compound' | 'okurigana';
}

const REPLACEMENTS: Replacement[] = [
  // --- Bagian 3B: Hiragana inside ruby base (22 occurrences) ---
  {from: '<ruby>気持ち<rt>きもち</rt></ruby>', to: '<ruby>気持<rt>きも</rt></ruby>ち', category: 'okurigana'},
  {from: '<ruby>締め切り<rt>しめきり</rt></ruby>', to: '<ruby>締<rt>し</rt></ruby>め<ruby>切<rt>き</rt></ruby>り', category: 'okurigana'},
  {from: '<ruby>干ばつ<rt>かんばつ</rt></ruby>', to: '<ruby>干<rt>かん</rt></ruby>ばつ', category: 'okurigana'},
  {from: '<ruby>気遣い<rt>きづかい</rt></ruby>', to: '<ruby>気遣<rt>きづか</rt></ruby>い', category: 'okurigana'},
  {from: '<ruby>間取り<rt>まどり</rt></ruby>', to: '<ruby>間取<rt>まど</rt></ruby>り', category: 'okurigana'},
  {from: '<ruby>偏り<rt>かたより</rt></ruby>', to: '<ruby>偏<rt>かたよ</rt></ruby>り', category: 'okurigana'},
  {from: '<ruby>兆し<rt>きざし</rt></ruby>', to: '<ruby>兆<rt>きざ</rt></ruby>し', category: 'okurigana'},
  {from: '<ruby>間違い<rt>まちがい</rt></ruby>', to: '<ruby>間違<rt>まちが</rt></ruby>い', category: 'okurigana'},
  {from: '<ruby>お客様<rt>おきゃくさま</rt></ruby>', to: 'お<ruby>客様<rt>きゃくさま</rt></ruby>', category: 'okurigana'},
  {from: '<ruby>訴える<rt>うったえる</rt></ruby>', to: '<ruby>訴<rt>うった</rt></ruby>える', category: 'okurigana'},
  {from: '<ruby>避ける<rt>さける</rt></ruby>', to: '<ruby>避<rt>さ</rt></ruby>ける', category: 'okurigana'},
  {from: '<ruby>小さな<rt>ちいさな</rt></ruby>', to: '<ruby>小<rt>ちい</rt></ruby>さな', category: 'okurigana'},
  {from: '<ruby>通り<rt>とおり</rt></ruby>', to: '<ruby>通<rt>とお</rt></ruby>り', category: 'okurigana'},
  {from: '<ruby>使いすぎ<rt>つかいすぎ</rt></ruby>', to: '<ruby>使<rt>つか</rt></ruby>いすぎ', category: 'okurigana'},
  {from: '<ruby>強い<rt>つよい</rt></ruby>', to: '<ruby>強<rt>つよ</rt></ruby>い', category: 'okurigana'},
  {from: '<ruby>仕組み<rt>しくみ</rt></ruby>', to: '<ruby>仕組<rt>しく</rt></ruby>み', category: 'okurigana'},
  {from: '<ruby>じっくり<rt>じっくり</rt></ruby>', to: 'じっくり', category: 'okurigana'},
  {from: '<ruby>最も<rt>もっとも</rt></ruby>', to: '<ruby>最<rt>もっと</rt></ruby>も', category: 'okurigana'},

  // --- Bagian 3A: Half-annotated non-number compounds ---
  {from: '前<ruby>年<rt>とし</rt></ruby>より<ruby>上<rt>うえ</rt></ruby>がった', to: '<ruby>前年<rt>ぜんねん</rt></ruby>より<ruby>上<rt>あ</rt></ruby>がった', category: 'compound'},
  {from: '前<ruby>年<rt>とし</rt></ruby>', to: '<ruby>前年<rt>ぜんねん</rt></ruby>', category: 'compound'},
  {from: '今<ruby>月<rt>つき</rt></ruby>', to: '<ruby>今月<rt>こんげつ</rt></ruby>', category: 'compound'},
  {from: '放課<ruby>後<rt>あと</rt></ruby>', to: '<ruby>放課後<rt>ほうかご</rt></ruby>', category: 'compound'},
  {from: '手<ruby>紙<rt>かみ</rt></ruby>', to: '<ruby>手紙<rt>てがみ</rt></ruby>', category: 'compound'},
  {from: '<ruby>駐車<rt>ちゅうしゃ</rt></ruby>場', to: '<ruby>駐車場<rt>ちゅうしゃじょう</rt></ruby>', category: 'compound'},
  {from: '名<ruby>前<rt>まえ</rt></ruby>', to: '<ruby>名前<rt>なまえ</rt></ruby>', category: 'compound'},
  {from: '来<ruby>週<rt>しゅう</rt></ruby>', to: '<ruby>来週<rt>らいしゅう</rt></ruby>', category: 'compound'},
  {from: '<ruby>洗濯<rt>せんたく</rt></ruby>物', to: '<ruby>洗濯物<rt>せんたくもの</rt></ruby>', category: 'compound'},
  {from: '梅<ruby>雨<rt>あめ</rt></ruby>', to: '<ruby>梅雨<rt>つゆ</rt></ruby>', category: 'compound'},
  {from: '昨<ruby>夜<rt>よる</rt></ruby>', to: '<ruby>昨夜<rt>さくや</rt></ruby>', category: 'compound'},
  {from: '全<ruby>国<rt>くに</rt></ruby>', to: '<ruby>全国<rt>ぜんこく</rt></ruby>', category: 'compound'},
  {from: '実<ruby>家<rt>いえ</rt></ruby>', to: '<ruby>実家<rt>じっか</rt></ruby>', category: 'compound'},
  {from: '中<ruby>心<rt>こころ</rt></ruby>', to: '<ruby>中心<rt>ちゅうしん</rt></ruby>', category: 'compound'},
  {from: '大<ruby>声<rt>こえ</rt></ruby>', to: '<ruby>大声<rt>おおごえ</rt></ruby>', category: 'compound'},
  {from: '<ruby>消防<rt>しょうぼう</rt></ruby>署', to: '<ruby>消防署<rt>しょうぼうしょ</rt></ruby>', category: 'compound'},
  {from: '<ruby>容疑<rt>ようぎ</rt></ruby>者', to: '<ruby>容疑者<rt>ようぎしゃ</rt></ruby>', category: 'compound'},
  {from: '市<ruby>議会<rt>ぎかい</rt></ruby>', to: '<ruby>市議会<rt>しぎかい</rt></ruby>', category: 'compound'},
  {from: '<ruby>既婚<rt>きこん</rt></ruby>者', to: '<ruby>既婚者<rt>きこんしゃ</rt></ruby>', category: 'compound'},
  {from: '値<ruby>上<rt>うえ</rt></ruby>げ', to: '<ruby>値上<rt>ねあ</rt></ruby>げ', category: 'compound'},
  {from: '河<ruby>川<rt>かわ</rt></ruby>', to: '<ruby>河川<rt>かせん</rt></ruby>', category: 'compound'},
  {from: '<ruby>掲示<rt>けいじ</rt></ruby>板', to: '<ruby>掲示板<rt>けいじばん</rt></ruby>', category: 'compound'},
  {from: '<ruby>関係<rt>かんけい</rt></ruby>者', to: '<ruby>関係者<rt>かんけいしゃ</rt></ruby>', category: 'compound'},
  {from: '双<ruby>方<rt>かた</rt></ruby>', to: '<ruby>双方<rt>そうほう</rt></ruby>', category: 'compound'},
  {from: '毎<ruby>月<rt>つき</rt></ruby>', to: '<ruby>毎月<rt>まいつき</rt></ruby>', category: 'compound'},
  {from: '先<ruby>人<rt>ひと</rt></ruby>', to: '<ruby>先人<rt>せんじん</rt></ruby>', category: 'compound'},
  {from: '最<ruby>新<rt>あたら</rt></ruby>', to: '<ruby>最新<rt>さいしん</rt></ruby>', category: 'compound'},
  {from: '二酸化<ruby>炭素<rt>たんそ</rt></ruby>', to: '<ruby>二酸化炭素<rt>にさんかたんそ</rt></ruby>', category: 'compound'},
  {from: '<ruby>貿易<rt>ぼうえき</rt></ruby>額', to: '<ruby>貿易額<rt>ぼうえきがく</rt></ruby>', category: 'compound'},
  {from: '年々<ruby>増加<rt>ぞうか</rt></ruby>', to: '<ruby>年々<rt>ねんねん</rt></ruby><ruby>増加<rt>ぞうか</rt></ruby>', category: 'compound'},
  {from: '年々<ruby>厳<rt>きび</rt></ruby>', to: '<ruby>年々<rt>ねんねん</rt></ruby><ruby>厳<rt>きび</rt></ruby>', category: 'compound'},
  {from: '<ruby>高齢<rt>こうれい</rt></ruby>者', to: '<ruby>高齢者<rt>こうれいしゃ</rt></ruby>', category: 'compound'},
  {from: '<ruby>保育<rt>ほいく</rt></ruby>所', to: '<ruby>保育所<rt>ほいくしょ</rt></ruby>', category: 'compound'},
  {from: '<ruby>消費<rt>しょうひ</rt></ruby>者', to: '<ruby>消費者<rt>しょうひしゃ</rt></ruby>', category: 'compound'},
  {from: '<ruby>違反<rt>いはん</rt></ruby>者', to: '<ruby>違反者<rt>いはんしゃ</rt></ruby>', category: 'compound'},
  {from: '<ruby>困窮<rt>こんきゅう</rt></ruby>者', to: '<ruby>困窮者<rt>こんきゅうしゃ</rt></ruby>', category: 'compound'},
  {from: '今年<ruby>最高<rt>さいこう</rt></ruby>', to: '<ruby>今年<rt>ことし</rt></ruby><ruby>最高<rt>さいこう</rt></ruby>', category: 'compound'},
  {from: '関東<ruby>平野<rt>へいや</rt></ruby>', to: '<ruby>関東平野<rt>かんとうへいや</rt></ruby>', category: 'compound'},
  {from: '日本<ruby>最大<rt>さいだい</rt></ruby>', to: '<ruby>日本<rt>にほん</rt></ruby><ruby>最大<rt>さいだい</rt></ruby>', category: 'compound'},
  {from: '<ruby>卒業<rt>そつぎょう</rt></ruby>後', to: '<ruby>卒業後<rt>そつぎょうご</rt></ruby>', category: 'compound'},
  {from: '<ruby>入<rt>にゅう</rt></ruby><ruby>店<rt>みせ</rt></ruby><ruby>時<rt>じ</rt></ruby>に手<ruby>指<rt>ゆび</rt></ruby>', to: '<ruby>入店時<rt>にゅうてんじ</rt></ruby>に<ruby>手指<rt>しゅし</rt></ruby>', category: 'compound'},
  {from: '一時<ruby>中断<rt>ちゅうだん</rt></ruby>', to: '<ruby>一時<rt>いちじ</rt></ruby><ruby>中断<rt>ちゅうだん</rt></ruby>', category: 'compound'},
  {from: '<ruby>海外<rt>かいがい</rt></ruby>市場', to: '<ruby>海外<rt>かいがい</rt></ruby><ruby>市場<rt>しじょう</rt></ruby>', category: 'compound'},
  {from: '<ruby>外国<rt>がいこく</rt></ruby>人', to: '<ruby>外国人<rt>がいこくじん</rt></ruby>', category: 'compound'},
  {from: '<ruby>利用<rt>りよう</rt></ruby>者', to: '<ruby>利用者<rt>りようしゃ</rt></ruby>', category: 'compound'},
  {from: '<ruby>責任<rt>せきにん</rt></ruby>者', to: '<ruby>責任者<rt>せきにんしゃ</rt></ruby>', category: 'compound'},
  {from: '<ruby>配送<rt>はいそう</rt></ruby>中', to: '<ruby>配送中<rt>はいそうちゅう</rt></ruby>', category: 'compound'},
  {from: '<ruby>手術<rt>しゅじゅつ</rt></ruby>後', to: '<ruby>手術後<rt>しゅじゅつご</rt></ruby>', category: 'compound'},
  {from: '<ruby>購読<rt>こうどく</rt></ruby>者<ruby>数<rt>すう</rt></ruby>', to: '<ruby>購読者数<rt>こうどくしゃすう</rt></ruby>', category: 'compound'},
  {from: '一時<ruby>暴落<rt>ぼうらく</rt></ruby>', to: '<ruby>一時<rt>いちじ</rt></ruby><ruby>暴落<rt>ぼうらく</rt></ruby>', category: 'compound'},
  {from: '<ruby>連休<rt>れんきゅう</rt></ruby>中', to: '<ruby>連休中<rt>れんきゅうちゅう</rt></ruby>', category: 'compound'},
  {from: '歌<ruby>手<rt>て</rt></ruby>', to: '<ruby>歌手<rt>かしゅ</rt></ruby>', category: 'compound'},
  {from: '途<ruby>中<rt>なか</rt></ruby>', to: '<ruby>途中<rt>とちゅう</rt></ruby>', category: 'compound'},
  {from: '夕<ruby>日<rt>ひ</rt></ruby>', to: '<ruby>夕日<rt>ゆうひ</rt></ruby>', category: 'compound'},
  {from: '苦<ruby>手<rt>て</rt></ruby>', to: '<ruby>苦手<rt>にがて</rt></ruby>', category: 'compound'},
  {from: '登<ruby>山<rt>やま</rt></ruby>', to: '<ruby>登山<rt>とざん</rt></ruby>', category: 'compound'},
  {from: '仕<ruby>上<rt>うえ</rt></ruby>げた', to: '<ruby>仕上<rt>しあ</rt></ruby>げた', category: 'compound'},
  {from: '休<ruby>日<rt>ひ</rt></ruby>', to: '<ruby>休日<rt>きゅうじつ</rt></ruby>', category: 'compound'},
  {from: '友<ruby>人<rt>ひと</rt></ruby>', to: '<ruby>友人<rt>ゆうじん</rt></ruby>', category: 'compound'},
  {from: '役<ruby>目<rt>め</rt></ruby>', to: '<ruby>役目<rt>やくめ</rt></ruby>', category: 'compound'},
  {from: '教<ruby>養<rt>やしな</rt></ruby>', to: '<ruby>教養<rt>きょうよう</rt></ruby>', category: 'compound'},
  {from: '<ruby>重<rt>かさ</rt></ruby>要', to: '<ruby>重要<rt>じゅうよう</rt></ruby>', category: 'compound'},
  {from: '<ruby>研究<rt>けんきゅう</rt></ruby>者', to: '<ruby>研究者<rt>けんきゅうしゃ</rt></ruby>', category: 'compound'},
  {from: '<ruby>勉強<rt>べんきょう</rt></ruby>中', to: '<ruby>勉強中<rt>べんきょうちゅう</rt></ruby>', category: 'compound'},
  {from: '<ruby>今月<rt>こんげつ</rt></ruby>中', to: '<ruby>今月中<rt>こんげつじゅう</rt></ruby>', category: 'compound'},
  {from: '<ruby>期間<rt>きかん</rt></ruby>中', to: '<ruby>期間中<rt>きかんちゅう</rt></ruby>', category: 'compound'},
  {from: '<ruby>休館<rt>きゅうかん</rt></ruby>中', to: '<ruby>休館中<rt>きゅうかんちゅう</rt></ruby>', category: 'compound'},
  {from: '<ruby>技術<rt>ぎじゅつ</rt></ruby>者', to: '<ruby>技術者<rt>ぎじゅつしゃ</rt></ruby>', category: 'compound'},
];

for (const r of REPLACEMENTS) {
  if (stripRubyHtml(r.from) !== stripRubyHtml(r.to)) {
    throw new Error(`Rule changes plain text: ${r.from} -> ${r.to}`);
  }
}

function applyReplacements(text: string): {next: string; counts: {compound: number; okurigana: number}} {
  let next = text;
  const counts = {compound: 0, okurigana: 0};
  for (const r of REPLACEMENTS) {
    if (next.includes(r.from)) {
      const parts = next.split(r.from);
      counts[r.category] += parts.length - 1;
      next = parts.join(r.to);
    }
  }
  if (stripRubyHtml(text) !== stripRubyHtml(next)) {
    throw new Error(`Plain text diverged after applying replacements!`);
  }
  return {next, counts};
}

function processJson(relPath: string, fields: string[]) {
  const full = path.resolve(process.cwd(), relPath);
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  let compound = 0;
  let okurigana = 0;
  let changed = false;
  for (const item of data) {
    for (const f of fields) {
      if (typeof item[f] === 'string') {
        const res = applyReplacements(item[f]);
        if (res.next !== item[f]) {
          item[f] = res.next;
          compound += res.counts.compound;
          okurigana += res.counts.okurigana;
          changed = true;
        }
      } else if (Array.isArray(item[f])) {
        for (let i = 0; i < item[f].length; i++) {
          if (typeof item[f][i] === 'string') {
            const res = applyReplacements(item[f][i]);
            if (res.next !== item[f][i]) {
              item[f][i] = res.next;
              compound += res.counts.compound;
              okurigana += res.counts.okurigana;
              changed = true;
            }
          }
        }
      }
    }
  }
  if (changed) {
    fs.writeFileSync(full, JSON.stringify(data), 'utf8');
  }
  return {compound, okurigana, changed};
}

function processTs(relPath: string) {
  const full = path.resolve(process.cwd(), relPath);
  const orig = fs.readFileSync(full, 'utf8');
  const res = applyReplacements(orig);
  const changed = res.next !== orig;
  if (changed) {
    fs.writeFileSync(full, res.next, 'utf8');
  }
  return {compound: res.counts.compound, okurigana: res.counts.okurigana, changed};
}

function main() {
  const results = [
    ['src/data/kanjiVocabData.json', processJson('src/data/kanjiVocabData.json', ['exRuby'])],
    ['src/data/kotobaData.json', processJson('src/data/kotobaData.json', ['exRuby', 'ex2Ruby'])],
    ['src/data/bunpouOrigData.json', processJson('src/data/bunpouOrigData.json', ['ex', 'ex2'])],
    ['src/data/bunpouExtra.ts', processTs('src/data/bunpouExtra.ts')],
    ['src/data/kanjiVocabExtra.ts', processTs('src/data/kanjiVocabExtra.ts')],
    ['src/data/kotobaExtra.ts', processTs('src/data/kotobaExtra.ts')],
    ['src/data/dokkaiOrigData.json', processJson('src/data/dokkaiOrigData.json', ['paras', 'parasB'])],
    ['src/data/dokkai.ts', processTs('src/data/dokkai.ts')],
  ] as const;

  let totalCompound = 0;
  let totalOkurigana = 0;
  for (const [file, r] of results) {
    totalCompound += r.compound;
    totalOkurigana += r.okurigana;
    if (r.changed) {
      console.log(`${file}: compound=${r.compound}, okurigana=${r.okurigana}`);
    }
  }
  console.log(`Total fixed: compound=${totalCompound}, okurigana=${totalOkurigana}`);
}

main();
