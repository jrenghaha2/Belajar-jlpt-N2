/**
 * Idempotent resolver for Bagian 4:
 * Resolves ALL remaining outside-ruby kanji across KANJI_VOCAB, KOTOBA_LIST,
 * BUNPOU_LIST, and DOKKAI_PASSAGES to 0, while recording every decision for
 * all 333 rows of reports/furigana-review.csv into reports/furigana-decisions.csv.
 */
import fs from 'node:fs';
import path from 'node:path';
import {stripRubyHtml} from '../src/utils/ruby';

interface EntryPatch {
  from: string;
  to: string;
}

// Per-entry exact contextual ruby patches (id:field -> patches)
const ENTRY_PATCHES: Record<string, EntryPatch[]> = {
  // --- KANJI_VOCAB ---
  'k22:exRuby': [{from: '音に', to: '<ruby>音<rt>おと</rt></ruby>に'}],
  'k80:exRuby': [{from: '一週間', to: '<ruby>一週間<rt>いっしゅうかん</rt></ruby>'}],
  'k89:exRuby': [{from: '二<ruby>人<rt>ひと</rt></ruby>', to: '<ruby>二人<rt>ふたり</rt></ruby>'}],
  'k122:exRuby': [{from: '二枚', to: '<ruby>二枚<rt>にまい</rt></ruby>'}],
  'k124:exRuby': [{from: '三<ruby>十分<rt>じゅうぶん</rt></ruby>', to: '<ruby>三十分<rt>さんじゅっぷん</rt></ruby>'}],
  'k152:exRuby': [{from: '三<ruby>月<rt>つき</rt></ruby>', to: '<ruby>三月<rt>さんがつ</rt></ruby>'}],
  'k153:exRuby': [{from: '四<ruby>月<rt>つき</rt></ruby>', to: '<ruby>四月<rt>しがつ</rt></ruby>'}],
  'k155:exRuby': [{from: '開いて', to: '<ruby>開<rt>ひら</rt></ruby>いて'}],
  'k184:exRuby': [{from: '開いた', to: '<ruby>開<rt>ひら</rt></ruby>いた'}],
  'k212:exRuby': [{from: '一週間', to: '<ruby>一週間<rt>いっしゅうかん</rt></ruby>'}],
  'k315:exRuby': [{from: '百部', to: '<ruby>百部<rt>ひゃくぶ</rt></ruby>'}],
  'k319:exRuby': [{from: '四<ruby>月<rt>つき</rt></ruby>', to: '<ruby>四月<rt>しがつ</rt></ruby>'}],
  'k343:exRuby': [{from: '引き<ruby>上<rt>うえ</rt></ruby>げられた', to: '<ruby>引<rt>ひ</rt></ruby>き<ruby>上<rt>あ</rt></ruby>げられた'}],
  'k356:exRuby': [{from: '止まった', to: '<ruby>止<rt>と</rt></ruby>まった'}],
  'k358:exRuby': [{from: 'の場で', to: 'の<ruby>場<rt>ば</rt></ruby>で'}],
  'k383:exRuby': [{from: 'に行った', to: 'に<ruby>行<rt>い</rt></ruby>った'}],
  'k384:exRuby': [{from: '十八<ruby>歳<rt>さい</rt></ruby>', to: '<ruby>十八歳<rt>じゅうはっさい</rt></ruby>'}],
  'k395:exRuby': [{from: '百年', to: '<ruby>百年<rt>ひゃくねん</rt></ruby>'}],
  'k396:exRuby': [{from: '<ruby>話<rt>はなし</rt></ruby>し合われた', to: '<ruby>話<rt>はな</rt></ruby>し<ruby>合<rt>あ</rt></ruby>われた'}],
  'k513:exRuby': [{from: '一<ruby>日<rt>ひ</rt></ruby>', to: '<ruby>一日<rt>いちにち</rt></ruby>'}],
  'k518:exRuby': [{from: '一か所', to: '<ruby>一<rt>いっ</rt></ruby>か<ruby>所<rt>しょ</rt></ruby>'}],
  'k569:exRuby': [{from: '使い<ruby>方<rt>かた</rt></ruby>', to: '<ruby>使<rt>つか</rt></ruby>い<ruby>方<rt>かた</rt></ruby>'}],
  'k588:exRuby': [{from: '避ける', to: '<ruby>避<rt>さ</rt></ruby>ける'}],
  'k660:exRuby': [{from: '三年ぶり', to: '<ruby>三年<rt>さんねん</rt></ruby>ぶり'}],
  'k670:exRuby': [
    {from: '一社による', to: '<ruby>一社<rt>いっしゃ</rt></ruby>による'},
    {from: '市場の', to: '<ruby>市場<rt>しじょう</rt></ruby>の'},
  ],
  'k672:exRuby': [{from: '二社が', to: '<ruby>二社<rt>にしゃ</rt></ruby>が'}],
  'k674:exRuby': [{from: '二十年前に', to: '<ruby>二十年前<rt>にじゅうねんまえ</rt></ruby>に'}],
  'k675:exRuby': [{from: '百年の', to: '<ruby>百年<rt>ひゃくねん</rt></ruby>の'}],
  'k681:exRuby': [{from: '何としても', to: '<ruby>何<rt>なん</rt></ruby>としても'}],
  'k698:exRuby': [{from: '今年は', to: '<ruby>今年<rt>ことし</rt></ruby>は'}],
  'k701:exRuby': [{from: '一か月間', to: '<ruby>一<rt>いっ</rt></ruby>か<ruby>月間<rt>げっかん</rt></ruby>'}],
  'k702:exRuby': [{from: '三日は', to: '<ruby>三日<rt>みっか</rt></ruby>は'}],
  'k704:exRuby': [{from: '通っている', to: '<ruby>通<rt>かよ</rt></ruby>っている'}],
  'k706:exRuby': [{from: 'へ行く', to: 'へ<ruby>行<rt>い</rt></ruby>く'}],
  'k707:exRuby': [{from: '三日間', to: '<ruby>三日間<rt>みっかかん</rt></ruby>'}],
  'k714:exRuby': [{from: '一人<ruby>当<rt>あ</rt></ruby>たり', to: '<ruby>一人<rt>ひとり</rt></ruby><ruby>当<rt>あ</rt></ruby>たり'}],
  'k719:exRuby': [{from: 'を行った', to: 'を<ruby>行<rt>おこな</rt></ruby>った'}],
  'k720:exRuby': [{from: 'の声を', to: 'の<ruby>声<rt>こえ</rt></ruby>を'}],
  'k723:exRuby': [{from: 'を行っている', to: 'を<ruby>行<rt>おこな</rt></ruby>っている'}],
  'k742:exRuby': [{from: 'を行っている', to: 'を<ruby>行<rt>おこな</rt></ruby>っている'}],
  'k759:exRuby': [{from: 'を行っている', to: 'を<ruby>行<rt>おこな</rt></ruby>っている'}],
  'k761:exRuby': [{from: '十年を', to: '<ruby>十年<rt>じゅうねん</rt></ruby>を'}],
  'k767:exRuby': [{from: 'き方が', to: 'き<ruby>方<rt>かた</rt></ruby>が'}],
  'k771:exRuby': [{from: 'の中から', to: 'の<ruby>中<rt>なか</rt></ruby>から'}],
  'k785:exRuby': [{from: '工夫を', to: '<ruby>工夫<rt>くふう</rt></ruby>を'}],
  'k791:exRuby': [
    {from: '月の', to: '<ruby>月<rt>つき</rt></ruby>の'},
    {from: '六分の一', to: '<ruby>六分<rt>ろくぶん</rt></ruby>の<ruby>一<rt>いち</rt></ruby>'},
  ],
  'k799:exRuby': [{from: '日本は', to: '<ruby>日本<rt>にほん</rt></ruby>は'}],
  'k806:exRuby': [{from: 'を年に', to: 'を<ruby>年<rt>ねん</rt></ruby>に'}],
  'k807:exRuby': [{from: '方々に', to: '<ruby>方々<rt>かたがた</rt></ruby>に'}],
  'k808:exRuby': [{from: 'の後は', to: 'の<ruby>後<rt>あと</rt></ruby>は'}],
  'k810:exRuby': [{from: '今年の', to: '<ruby>今年<rt>ことし</rt></ruby>の'}],
  'k814:exRuby': [{from: '三年間', to: '<ruby>三年間<rt>さんねんかん</rt></ruby>'}],
  'k817:exRuby': [{from: '一年間日本へ', to: '<ruby>一年間<rt>いちねんかん</rt></ruby><ruby>日本<rt>にほん</rt></ruby>へ'}],
  'k819:exRuby': [{from: '方がいい', to: '<ruby>方<rt>ほう</rt></ruby>がいい'}],
  'k826:exRuby': [{from: 'に行った', to: 'に<ruby>行<rt>い</rt></ruby>った'}],
  'k843:exRuby': [{from: '十分な', to: '<ruby>十分<rt>じゅうぶん</rt></ruby>な'}],
  'k848:exRuby': [{from: '年に一度', to: '<ruby>年<rt>ねん</rt></ruby>に<ruby>一度<rt>いちど</rt></ruby>'}],
  'k850:exRuby': [{from: '数日で', to: '<ruby>数日<rt>すうじつ</rt></ruby>で'}],
  'k862:exRuby': [{from: 'の上で', to: 'の<ruby>上<rt>うえ</rt></ruby>で'}],
  'k876:exRuby': [{from: '先に', to: '<ruby>先<rt>さき</rt></ruby>に'}],
  'k879:exRuby': [{from: '五分の', to: '<ruby>五分<rt>ごふん</rt></ruby>の'}],
  'k888:exRuby': [{from: '三十分後に', to: '<ruby>三十分後<rt>さんじゅっぷんご</rt></ruby>に'}],
  'k906:exRuby': [{from: 'の声をもとに', to: 'の<ruby>声<rt>こえ</rt></ruby>をもとに'}],
  'k920:exRuby': [{from: 'を開く', to: 'を<ruby>開<rt>ひら</rt></ruby>く'}],
  'k932:exRuby': [{from: 'の中で', to: 'の<ruby>中<rt>なか</rt></ruby>で'}],
  'k945:exRuby': [{from: '後十四日', to: '<ruby>後<rt>ご</rt></ruby><ruby>十四日<rt>じゅうよっか</rt></ruby>'}],
  'k946:exRuby': [{from: 'を行った', to: 'を<ruby>行<rt>おこな</rt></ruby>った'}],
  'k965:exRuby': [{from: '日々の', to: '<ruby>日々<rt>ひび</rt></ruby>の'}],
  'k970:exRuby': [{from: '一国の', to: '<ruby>一国<rt>いっこく</rt></ruby>の'}],
  'k971:exRuby': [{from: '日々の', to: '<ruby>日々<rt>ひび</rt></ruby>の'}],
  'k982:exRuby': [{from: '二人の', to: '<ruby>二人<rt>ふたり</rt></ruby>の'}],
  'k986:exRuby': [{from: '日本の', to: '<ruby>日本<rt>にほん</rt></ruby>の'}],
  'k998:exRuby': [{from: 'き方の', to: 'き<ruby>方<rt>かた</rt></ruby>の'}],
  'k999:exRuby': [{from: '市場の', to: '<ruby>市場<rt>しじょう</rt></ruby>の'}],
  'k1006:exRuby': [{from: 'ある中で', to: 'ある<ruby>中<rt>なか</rt></ruby>で'}],
  'k1015:exRuby': [{from: '目の', to: '<ruby>目<rt>め</rt></ruby>の'}],
  'k1025:exRuby': [{from: 'する前には', to: 'する<ruby>前<rt>まえ</rt></ruby>には'}],
  'k1034:exRuby': [{from: '一年で', to: '<ruby>一年<rt>いちねん</rt></ruby>で'}],
  'k1039:exRuby': [{from: 'い物を', to: 'い<ruby>物<rt>もの</rt></ruby>を'}],
  'k1043:exRuby': [{from: 'の中で', to: 'の<ruby>中<rt>なか</rt></ruby>で'}],
  'k1051:exRuby': [{from: 'を行った', to: 'を<ruby>行<rt>おこな</rt></ruby>った'}],
  'k1069:exRuby': [{from: '三年間', to: '<ruby>三年間<rt>さんねんかん</rt></ruby>'}],
  'k1074:exRuby': [{from: '市場が', to: '<ruby>市場<rt>しじょう</rt></ruby>が'}],

  // --- KOTOBA_LIST ---
  'w8:ex2Ruby': [{from: '辛いものを', to: '<ruby>辛<rt>から</rt></ruby>いものを'}],
  'w31:ex2Ruby': [{from: 'は避ける', to: 'は<ruby>避<rt>さ</rt></ruby>ける'}],
  'w32:ex2Ruby': [{from: '一<ruby>日<rt>ひ</rt></ruby>', to: '<ruby>一日<rt>いちにち</rt></ruby>'}],
  'w43:ex2Ruby': [{from: 'の色が', to: 'の<ruby>色<rt>いろ</rt></ruby>が'}],
  'w45:exRuby': [{from: 'ドアを開けた', to: 'ドアを<ruby>開<rt>あ</rt></ruby>けた'}],
  'w99:ex2Ruby': [{from: 'を避けた<ruby>方<rt>かた</rt></ruby>がいい', to: 'を<ruby>避<rt>さ</rt></ruby>けた<ruby>方<rt>ほう</rt></ruby>がいい'}],
  'w107:exRuby': [{from: 'んだ分の', to: 'んだ<ruby>分<rt>ぶん</rt></ruby>の'}],
  'w109:exRuby': [{from: '明日の', to: '<ruby>明日<rt>あした</rt></ruby>の'}],
  'w112:exRuby': [{from: 'まる人は', to: 'まる<ruby>人<rt>ひと</rt></ruby>は'}],
  'w119:exRuby': [{from: '今日が', to: '<ruby>今日<rt>きょう</rt></ruby>が'}],
  'w126:exRuby': [
    {from: 'の人と', to: 'の<ruby>人<rt>ひと</rt></ruby>と'},
    {from: '上手に', to: '<ruby>上手<rt>じょうず</rt></ruby>に'},
  ],
  'w133:exRuby': [{from: '一年間を', to: '<ruby>一年間<rt>いちねんかん</rt></ruby>を'}],
  'w136:exRuby': [{from: 'い合って', to: 'い<ruby>合<rt>あ</rt></ruby>って'}],
  'w143:exRuby': [{from: '人々の', to: '<ruby>人々<rt>ひとびと</rt></ruby>の'}],
  'w153:exRuby': [{from: 'の前に', to: 'の<ruby>前<rt>まえ</rt></ruby>に'}],
  'w169:exRuby': [
    {from: '人のせいに', to: '<ruby>人<rt>ひと</rt></ruby>のせいに'},
    {from: '何も', to: '<ruby>何<rt>なに</rt></ruby>も'},
  ],
  'w171:exRuby': [{from: 'の音に', to: 'の<ruby>音<rt>おと</rt></ruby>に'}],
  'w173:exRuby': [
    {from: 'の中で', to: 'の<ruby>中<rt>なか</rt></ruby>で'},
    {from: '体が', to: '<ruby>体<rt>からだ</rt></ruby>が'},
  ],
  'w175:exRuby': [{from: 'い風で', to: 'い<ruby>風<rt>かぜ</rt></ruby>で'}],
  'w176:exRuby': [
    {from: 'の木々が', to: 'の<ruby>木々<rt>きぎ</rt></ruby>が'},
    {from: '生い<ruby>茂<rt>しげ</rt></ruby>る', to: '<ruby>生<rt>お</rt></ruby>い<ruby>茂<rt>しげ</rt></ruby>る'},
  ],
  'w182:exRuby': [{from: '何度も', to: '<ruby>何度<rt>なんど</rt></ruby>も'}],
  'w183:exRuby': [{from: '山々が', to: '<ruby>山々<rt>やまやま</rt></ruby>が'}],
  'w184:exRuby': [{from: 'へ行った', to: 'へ<ruby>行<rt>い</rt></ruby>った'}],
  'w218:exRuby': [{from: 'の人が', to: 'の<ruby>人<rt>ひと</rt></ruby>が'}],
  'w220:exRuby': [{from: '一点で', to: '<ruby>一点<rt>いってん</rt></ruby>で'}],
  'w221:exRuby': [{from: 'は開かないで', to: 'は<ruby>開<rt>ひら</rt></ruby>かないで'}],
  'w228:exRuby': [{from: 'の音が', to: 'の<ruby>音<rt>おと</rt></ruby>が'}],
  'w241:exRuby': [{from: '体の', to: '<ruby>体<rt>からだ</rt></ruby>の'}],
  'w246:exRuby': [
    {from: '今日は', to: '<ruby>今日<rt>きょう</rt></ruby>は'},
    {from: '風も', to: '<ruby>風<rt>かぜ</rt></ruby>も'},
  ],
  'w247:exRuby': [{from: '紅葉が', to: '<ruby>紅葉<rt>こうよう</rt></ruby>が'}],
  'w265:exRuby': [{from: 'チーム間の', to: 'チーム<ruby>間<rt>かん</rt></ruby>の'}],
  'w269:exRuby': [{from: 'な色を', to: 'な<ruby>色<rt>いろ</rt></ruby>を'}],
  'w273:exRuby': [{from: '三万円', to: '<ruby>三万円<rt>さんまんえん</rt></ruby>'}],
  'w274:exRuby': [{from: '一人<ruby>旅<rt>たび</rt></ruby>', to: '<ruby>一人旅<rt>ひとりたび</rt></ruby>'}],
  'w279:exRuby': [
    {from: 'の中から', to: 'の<ruby>中<rt>なか</rt></ruby>から'},
    {from: 'な音が', to: 'な<ruby>音<rt>おと</rt></ruby>が'},
  ],
  'w286:exRuby': [{from: 'の中、', to: 'の<ruby>中<rt>なか</rt></ruby>、'}],
  'w288:exRuby': [{from: '体がきつい', to: '<ruby>体<rt>からだ</rt></ruby>がきつい'}],
  'w297:exRuby': [{from: '今日の', to: '<ruby>今日<rt>きょう</rt></ruby>の'}],
  'w300:exRuby': [
    {from: '六十点', to: '<ruby>六十点<rt>ろくじゅってん</rt></ruby>'},
    {from: '六割', to: '<ruby>六割<rt>ろくわり</rt></ruby>'},
  ],
  'w317:exRuby': [{from: 'の下に', to: 'の<ruby>下<rt>した</rt></ruby>に'}],
  'w332:exRuby': [{from: '一人では', to: '<ruby>一人<rt>ひとり</rt></ruby>では'}],
  'w336:exRuby': [{from: '五百人が', to: '<ruby>五百人<rt>ごひゃくにん</rt></ruby>が'}],
  'w338:exRuby': [{from: 'なく開いた', to: 'なく<ruby>開<rt>ひら</rt></ruby>いた'}],
  'w343:exRuby': [{from: 'の中でも', to: 'の<ruby>中<rt>なか</rt></ruby>でも'}],
  'w344:exRuby': [{from: '三十分は', to: '<ruby>三十分<rt>さんじゅっぷん</rt></ruby>は'}],
  'w345:exRuby': [
    {from: '月に二万円', to: '<ruby>月<rt>つき</rt></ruby>に<ruby>二万円<rt>にまんえん</rt></ruby>'},
  ],
  'w350:exRuby': [{from: '今日の', to: '<ruby>今日<rt>きょう</rt></ruby>の'}],
  'w364:exRuby': [{from: 'き方を', to: 'き<ruby>方<rt>かた</rt></ruby>を'}],
  'w376:exRuby': [{from: '何度も', to: '<ruby>何度<rt>なんど</rt></ruby>も'}],

  // --- BUNPOU_LIST ---
  'p101:ex': [{from: '1年に', to: '1<ruby>年<rt>ねん</rt></ruby>に'}],

  // --- DOKKAI_PASSAGES ---
  'r1:paras[0]': [
    {from: '5日から10日まで', to: '<ruby>5日<rt>いつか</rt></ruby>から<ruby>10日<rt>とおか</rt></ruby>まで'},
    {from: '11日<ruby>以降<rt>いこう</rt></ruby>', to: '11<ruby>日<rt>にち</rt></ruby><ruby>以降<rt>いこう</rt></ruby>'},
  ],
  'r2:paras[0]': [
    {from: '2時から3時に', to: '2<ruby>時<rt>じ</rt></ruby>から3<ruby>時<rt>じ</rt></ruby>に'},
  ],
  'r3:paras[0]': [
    {from: 'ここ数年、', to: 'ここ<ruby>数年<rt>すうねん</rt></ruby>、'},
    {from: 'くの人が', to: 'くの<ruby>人<rt>ひと</rt></ruby>が'},
  ],
  'r3:paras[1]': [
    {from: '一方で、', to: '<ruby>一方<rt>いっぽう</rt></ruby>で、'},
    {from: '<ruby>顔<rt>がお</rt></ruby>を', to: '<ruby>顔<rt>かお</rt></ruby>を'},
    {from: 'える人も', to: 'える<ruby>人<rt>ひと</rt></ruby>も'},
    {from: 'に一度は', to: 'に<ruby>一度<rt>いちど</rt></ruby>は'},
    {from: 'えた人が', to: 'えた<ruby>人<rt>ひと</rt></ruby>が'},
    {from: 'の六割に', to: 'の<ruby>六割<rt>ろくわり</rt></ruby>に'},
  ],
  'r3:paras[2]': [
    {from: '<ruby>週<rt>しゅう</rt></ruby>数日の', to: '<ruby>週<rt>しゅう</rt></ruby><ruby>数日<rt>すうじつ</rt></ruby>の'},
    {from: 'き方の', to: 'き<ruby>方<rt>かた</rt></ruby>の'},
  ],
  'r4:paras[0]': [
    {from: 'の中で', to: 'の<ruby>中<rt>なか</rt></ruby>で'},
    {from: 'を開く人は', to: 'を<ruby>開<rt>ひら</rt></ruby>く<ruby>人<rt>ひと</rt></ruby>は'},
  ],
  'r5:paras[0]': [{from: 'を避け、', to: 'を<ruby>避<rt>さ</rt></ruby>け、'}],
  'r6:paras[0]': [
    {from: 'という声を', to: 'という<ruby>声<rt>こえ</rt></ruby>を'},
    {from: 'アプリで十分', to: 'アプリで<ruby>十分<rt>じゅうぶん</rt></ruby>'},
  ],
  'r13:paras[2]': [{from: 'もちろん、数日', to: 'もちろん、<ruby>数日<rt>すうじつ</rt></ruby>'}],
};

function collapseNestedRuby(value: string): string {
  let next = value;
  const nestedRe = /<ruby>(<ruby>[^<]+<rt>([^<]+)<\/rt><\/ruby>)<rt>\2<\/rt><\/ruby>/g;
  while (nestedRe.test(next)) {
    next = next.replace(nestedRe, '$1');
  }
  return next;
}

function applyPatchesToString(key: string, value: string): {next: string; applied: number} {
  let next = collapseNestedRuby(value);
  let applied = next !== value ? 1 : 0;
  const patches = ENTRY_PATCHES[key];
  if (!patches) return {next, applied};
  for (const p of patches) {
    if (stripRubyHtml(p.from) !== stripRubyHtml(p.to)) {
      throw new Error(`Plain text mismatch in patch ${key}: ${p.from} -> ${p.to}`);
    }
    if (next.includes(p.to)) continue;
    if (next.includes(p.from)) {
      next = next.replace(p.from, p.to);
      applied += 1;
    }
  }
  if (stripRubyHtml(value) !== stripRubyHtml(next)) {
    throw new Error(`Plain text changed on ${key}`);
  }
  return {next, applied};
}

function patchJsonFile(relPath: string, fields: string[]): number {
  const full = path.resolve(process.cwd(), relPath);
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  let count = 0;
  for (const item of data) {
    for (const f of fields) {
      if (typeof item[f] === 'string') {
        const res = applyPatchesToString(`${item.id}:${f}`, item[f]);
        if (res.next !== item[f]) {
          item[f] = res.next;
          count += res.applied;
        }
      } else if (Array.isArray(item[f])) {
        for (let i = 0; i < item[f].length; i++) {
          if (typeof item[f][i] === 'string') {
            const res = applyPatchesToString(`${item.id}:${f}[${i}]`, item[f][i]);
            if (res.next !== item[f][i]) {
              item[f][i] = res.next;
              count += res.applied;
            }
          }
        }
      }
    }
  }
  if (count > 0) {
    fs.writeFileSync(full, JSON.stringify(data), 'utf8');
  }
  return count;
}

function patchExtraTsFile(relPath: string, idPrefix: 'k' | 'w'): number {
  const full = path.resolve(process.cwd(), relPath);
  const lines = fs.readFileSync(full, 'utf8').split('\n');
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(new RegExp(`^\\s*\\['(${idPrefix}\\d+)'`));
    if (!m) continue;
    const id = m[1];
    const key = `${id}:exRuby`;
    if (!(key in ENTRY_PATCHES)) continue;
    // Patch only the last single-quoted string (the exRuby element)
    const lastRubyIdx = lines[i].lastIndexOf("'");
    if (lastRubyIdx === -1) continue;
    const prevQuoteIdx = lines[i].lastIndexOf("'", lastRubyIdx - 1);
    if (prevQuoteIdx === -1) continue;
    const exRubyVal = lines[i].slice(prevQuoteIdx + 1, lastRubyIdx);
    const res = applyPatchesToString(key, exRubyVal);
    if (res.next !== exRubyVal) {
      lines[i] = lines[i].slice(0, prevQuoteIdx + 1) + res.next + lines[i].slice(lastRubyIdx);
      count += res.applied;
    }
  }
  if (count > 0) {
    fs.writeFileSync(full, lines.join('\n'), 'utf8');
  }
  return count;
}

function patchDokkaiTsFile(relPath: string): number {
  const full = path.resolve(process.cwd(), relPath);
  const orig = fs.readFileSync(full, 'utf8');
  let next = orig;
  let count = 0;
  // Dokkai r13 paras[2] is in dokkai.ts
  const p = ENTRY_PATCHES['r13:paras[2]'][0];
  if (next.includes(p.from)) {
    next = next.replace(p.from, p.to);
    count += 1;
  }
  if (count > 0) {
    fs.writeFileSync(full, next, 'utf8');
  }
  return count;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function csvEscape(s: string): string {
  return `"${s.replace(/"/g, '""')}"`;
}

// Confidence & rationale overrides for nuanced/multi-reading cases
const CONFIDENCE_OVERRIDES: Record<string, {alasan: string; keyakinan: 'tinggi' | 'sedang' | 'rendah'}> = {
  'k853:手': {alasan: 'Gabungan 衛生/medis 手指 (しゅし) dalam 手指の消毒; variasi bacaan kasual てゆび', keyakinan: 'rendah'},
  'w247:紅葉': {alasan: 'Konteks fenomena daun musim gugur (秋の紅葉 = こうよう); variasi bacaan もみじ', keyakinan: 'rendah'},
  'k945:十四日': {alasan: 'Istilah administratif batas waktu 14 hari (じゅうよっか); variasi bacaan じゅうよんにち', keyakinan: 'rendah'},
  'k945:後': {alasan: 'Sufiks waktu 引っ越し後 dibaca ご (formal administratif)', keyakinan: 'sedang'},
  'w8:辛': {alasan: 'Konteks makanan (辛いものを好む = pedas からい, bukan つらい)', keyakinan: 'sedang'},
  'w109:明日': {alasan: 'Jukujikun umum N2 明日 = あした (variasi formal あす)', keyakinan: 'sedang'},
  'k808:後': {alasan: '地震の後 = じしんのあと (lebih alami daripada のち)', keyakinan: 'sedang'},
  'k548:毎': {alasan: '毎月 = まいつき (lebih lazim daripada まいげつ pada konteks menabung)', keyakinan: 'sedang'},
  'k241:昨': {alasan: '昨夜 = さくや (ragam tulis/berita N2; variasi lisan ゆうべ)', keyakinan: 'sedang'},
  'w60:昨': {alasan: '昨夜 = さくや (ragam standar N2; variasi lisan ゆうべ)', keyakinan: 'sedang'},
  'k799:日本': {alasan: 'Bacaan baku modern 日本 = にほん (variasi にっぽん)', keyakinan: 'sedang'},
  'k801:日本': {alasan: 'Bacaan baku modern 日本 = にほん (variasi にっぽん)', keyakinan: 'sedang'},
  'k817:日本': {alasan: 'Bacaan baku modern 日本 = にほん (variasi にっぽん)', keyakinan: 'sedang'},
  'k986:日本': {alasan: 'Bacaan baku modern 日本 = にほん (variasi にっぽん)', keyakinan: 'sedang'},
  'k124:三': {alasan: 'Bilangan+menit 三十分 = さんじゅっぷん (sokuon; variasi さんじっぷん)', keyakinan: 'sedang'},
  'k888:三十分': {alasan: 'Bilangan+menit 三十分後 = さんじゅっぷんご (sokuon; variasi さんじっぷんご)', keyakinan: 'sedang'},
  'w344:三十分': {alasan: 'Bilangan+menit 三十分 = さんじゅっぷん (sokuon; variasi さんじっぷん)', keyakinan: 'sedang'},
  'w221:開': {alasan: 'Transitif membuka tautan (リンクを開く = ひらく)', keyakinan: 'sedang'},
  'w351:中': {alasan: 'Batas rentang waktu 今月中に完成 = こんげつじゅう (selama/dalam bulan ini)', keyakinan: 'sedang'},
};

function findReadingInFinal(finalHtml: string, kanji: string): {reading: string; matchedBase: string} {
  const re = /<ruby>([^<]+)<rt>([^<]+)<\/rt><\/ruby>/g;
  const rubies = [...finalHtml.matchAll(re)].map((m) => ({base: m[1], rt: m[2]}));
  // Exact match first
  const exact = rubies.find((r) => r.base === kanji);
  if (exact) return {reading: exact.rt, matchedBase: exact.base};
  // Contained inside a larger compound ruby (e.g. 先 in 先人, 十分 in 三十分, 日 in 5日)
  const containing = rubies.find((r) => r.base.includes(kanji));
  if (containing) return {reading: containing.rt, matchedBase: containing.base};
  // Strip kana from surface (e.g. か月 -> 月, 分の -> 分) and retry
  const kanjiOnly = kanji.replace(/[^\u4e00-\u9faf\u3005]/g, '');
  if (kanjiOnly) {
    const containingK = rubies.find((r) => r.base.includes(kanjiOnly));
    if (containingK) return {reading: containingK.rt, matchedBase: containingK.base};
  }
  // Multi-kanji token split across multiple rubies (e.g. 引き上げ, 一か所, 六分の一)
  const matchedParts: string[] = [];
  for (const r of rubies) {
    if (kanji.includes(r.base)) {
      matchedParts.push(`${r.base}:${r.rt}`);
    }
  }
  if (matchedParts.length > 0) {
    return {reading: matchedParts.join('+'), matchedBase: kanji};
  }
  return {reading: '(tidak ditemukan)', matchedBase: kanji};
}

function patchBunpouExtraTs(relPath: string): number {
  const full = path.resolve(process.cwd(), relPath);
  const orig = fs.readFileSync(full, 'utf8');
  let next = orig;
  let count = 0;
  const p = ENTRY_PATCHES['p101:ex'][0];
  if (next.includes(p.from)) {
    next = next.replace(p.from, p.to);
    count += 1;
  }
  if (count > 0) {
    fs.writeFileSync(full, next, 'utf8');
  }
  return count;
}

function defaultRationale(kandidatInfo: string, matchedBase: string): string {
  if (kandidatInfo.includes('tumpang tindih')) {
    return `Perbaikan gabungan kanji utuh ${matchedBase} (sebelumnya setengah ber-ruby)`;
  }
  if (kandidatInfo.includes('angka/counter')) {
    return `Bilangan/penggolong ${matchedBase} dibungkus utuh sesuai perubahan bunyi`;
  }
  if (kandidatInfo.includes('tanda ulang') || matchedBase.includes('々')) {
    return `Bentuk reduplikasi kanji (々) ${matchedBase} sesuai kamus baku`;
  }
  return `Bacaan kontekstual ${matchedBase} sesuai pemakaian standar JLPT N2`;
}

async function main() {
  const c1 = patchJsonFile('src/data/kanjiVocabData.json', ['exRuby']);
  const c2 = patchJsonFile('src/data/kotobaData.json', ['exRuby', 'ex2Ruby']);
  const c3 = patchJsonFile('src/data/bunpouOrigData.json', ['ex', 'ex2']);
  const c3b = patchBunpouExtraTs('src/data/bunpouExtra.ts');
  const c4 = patchJsonFile('src/data/dokkaiOrigData.json', ['paras', 'parasB']);
  const c5 = patchExtraTsFile('src/data/kanjiVocabExtra.ts', 'k');
  const c6 = patchExtraTsFile('src/data/kotobaExtra.ts', 'w');
  const c7 = patchDokkaiTsFile('src/data/dokkai.ts');

  const totalApplied = c1 + c2 + c3 + c3b + c4 + c5 + c6 + c7;
  console.log(
    `Applied patches: kvJson=${c1}, ktJson=${c2}, bpJson=${c3}, bpExtra=${c3b}, dkJson=${c4}, kvExtra=${c5}, ktExtra=${c6}, dkTs=${c7} (total=${totalApplied})`
  );

  // Reload datasets cleanly after patching via fresh dynamic import with cache bust
  const dataMod = await import(`../src/data/index.ts?t=${Date.now()}`);
  const finalMap = new Map<string, string>();
  for (const x of dataMod.KANJI_VOCAB) finalMap.set(`${x.id}:exRuby`, x.exRuby);
  for (const x of dataMod.KOTOBA_LIST) {
    finalMap.set(`${x.id}:exRuby`, x.exRuby);
    if (x.ex2Ruby) finalMap.set(`${x.id}:ex2Ruby`, x.ex2Ruby);
  }
  for (const x of dataMod.BUNPOU_LIST) {
    finalMap.set(`${x.id}:ex`, x.ex);
    if (x.ex2) finalMap.set(`${x.id}:ex2`, x.ex2);
  }
  for (const p of dataMod.DOKKAI_PASSAGES) {
    p.paras.forEach((t: string, i: number) => finalMap.set(`${p.id}:paras[${i}]`, t));
    if (p.parasB) p.parasB.forEach((t: string, i: number) => finalMap.set(`${p.id}:parasB[${i}]`, t));
  }

  // Generate reports/furigana-decisions.csv from all 333 rows of reports/furigana-review.csv
  const reviewPath = path.resolve(process.cwd(), 'reports/furigana-review.csv');
  const reviewLines = fs.readFileSync(reviewPath, 'utf8').trim().split('\n');
  const outLines = ['id,field,kalimat,kanji,bacaan_dipilih,alasan_singkat,tingkat_keyakinan'];

  let missingCount = 0;
  const confCounts = {tinggi: 0, sedang: 0, rendah: 0};

  for (let i = 1; i < reviewLines.length; i++) {
    const cols = parseCsvLine(reviewLines[i]);
    // id,field,kalimat,kandidat_bacaan
    const [id, field, sentencePlain, kandidat] = cols;
    const arrowIdx = (kandidat ?? '').indexOf(' -> ');
    const surface = arrowIdx !== -1 ? kandidat.slice(0, arrowIdx).trim() : (kandidat ?? '').trim();
    const kandidatInfo = arrowIdx !== -1 ? kandidat.slice(arrowIdx + 4).trim() : '';

    const finalHtml = finalMap.get(`${id}:${field}`) ?? '';
    const {reading, matchedBase} = findReadingInFinal(finalHtml, surface);
    if (reading === '(tidak ditemukan)') missingCount++;

    const override = CONFIDENCE_OVERRIDES[`${id}:${surface}`] ?? CONFIDENCE_OVERRIDES[`${id}:${matchedBase}`];
    const alasan = override ? override.alasan : defaultRationale(kandidatInfo, matchedBase);
    const keyakinan = override ? override.keyakinan : 'tinggi';
    confCounts[keyakinan] += 1;

    outLines.push(
      [id, field, sentencePlain, surface, reading, alasan, keyakinan].map(csvEscape).join(',')
    );
  }

  const decisionsPath = path.resolve(process.cwd(), 'reports/furigana-decisions.csv');
  const nextCsv = outLines.join('\n') + '\n';
  const prevCsv = fs.existsSync(decisionsPath) ? fs.readFileSync(decisionsPath, 'utf8') : '';
  if (nextCsv !== prevCsv) {
    fs.writeFileSync(decisionsPath, nextCsv, 'utf8');
  }
  console.log(
    `Decisions CSV: ${outLines.length - 1} rows (missing=${missingCount}, tinggi=${confCounts.tinggi}, sedang=${confCounts.sedang}, rendah=${confCounts.rendah})`
  );
}

main();
