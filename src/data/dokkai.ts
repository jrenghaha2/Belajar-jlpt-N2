import type {DokkaiPassage} from '../types';
import dokkaiOrigJson from './dokkaiOrigData.json';

const ORIGINAL_DOKKAI = (dokkaiOrigJson as DokkaiPassage[]).map((p) => {
  const rawLv = p.lv as string;
  const lv: DokkaiPassage['lv'] =
    rawLv === 'Pendek' || rawLv === 'Menengah' || rawLv === 'Panjang'
      ? rawLv
      : rawLv === 'Sedang'
        ? 'Menengah'
        : 'Pendek';
  return {...p, lv};
});

/**
 * 26 new authentic JLPT N2 Dokkai passages (total: 32 passages) spanning:
 * - Pendek (短文, ~200-300 chars)
 * - Menengah (中文, ~400-550 chars)
 * - Panjang (長文, ~680-900 chars)
 * - Perbandingan Dua Teks (統合理解, Teks A vs Teks B)
 * - Pencarian Informasi (情報検索, tabel jadwal & pengumuman)
 * All options are dynamically shuffled at render time via shuffleOptions().
 */
const EXTRA_DOKKAI: DokkaiPassage[] = [
  // ===== PENDEK (6 tambahan + 2 asli = 8) =====
  {
    id: 'r7',
    lv: 'Pendek',
    kind: 'Email Bisnis',
    title: '会議日程変更のお願い',
    titleRuby: '<ruby>会議<rt>かいぎ</rt></ruby><ruby>日程<rt>にってい</rt></ruby><ruby>変更<rt>へんこう</rt></ruby>のお<ruby>願<rt>ねが</rt></ruby>い',
    paras: [
      '<ruby>営業部<rt>えいぎょうぶ</rt></ruby>の<ruby>皆様<rt>みなさま</rt></ruby>、お<ruby>疲<rt>つか</rt></ruby>れ<ruby>様<rt>さま</rt></ruby>です。<ruby>来週<rt>らいしゅう</rt></ruby>の<ruby>火曜日<rt>かようび</rt></ruby><ruby>午後<rt>ごご</rt></ruby>2<ruby>時<rt>じ</rt></ruby>から<ruby>予定<rt>よてい</rt></ruby>していた<ruby>新製品<rt>しんせいひん</rt></ruby><ruby>企画<rt>きかく</rt></ruby><ruby>会議<rt>かいぎ</rt></ruby>ですが、<ruby>取引先<rt>とりひきさき</rt></ruby>との<ruby>緊急<rt>きんきゅう</rt></ruby><ruby>打<rt>う</rt></ruby>ち<ruby>合<rt>あ</rt></ruby>わせが<ruby>入<rt>はい</rt></ruby>ったため、<ruby>水曜日<rt>すいようび</rt></ruby>の<ruby>午前<rt>ごぜん</rt></ruby>10<ruby>時<rt>じ</rt></ruby>に<ruby>変更<rt>へんこう</rt></ruby>させてください。<ruby>会議室<rt>かいぎしつ</rt></ruby>は<ruby>変<rt>か</rt></ruby>わらず3<ruby>階<rt>かい</rt></ruby>のB<ruby>室<rt>しつ</rt></ruby>です。<ruby>資料<rt>しりょう</rt></ruby>は<ruby>前日<rt>ぜんじつ</rt></ruby>の<ruby>夕方<rt>ゆうがた</rt></ruby>までに<ruby>共有<rt>きょうゆう</rt></ruby>フォルダへアップロードしていただくようお<ruby>願<rt>ねが</rt></ruby>いいたします。<ruby>参加<rt>さんか</rt></ruby>が<ruby>難<rt>むずか</rt></ruby>しい<ruby>方<rt>かた</rt></ruby>は、<ruby>今週中<rt>こんしゅうじゅう</rt></ruby>に<ruby>私<rt>わたし</rt></ruby>までご<ruby>連絡<rt>れんらく</rt></ruby>ください。',
    ],
    qs: [
      {
        type: 'tujuan',
        q: 'このメールで<ruby>参加<rt>さんか</rt></ruby><ruby>者<rt>しゃ</rt></ruby>に<ruby>求<rt>もと</rt></ruby>められていることは<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>水曜日<rt>すいようび</rt></ruby>の<ruby>前日<rt>ぜんじつ</rt></ruby><ruby>夕方<rt>ゆうがた</rt></ruby>までに<ruby>資料<rt>しりょう</rt></ruby>を<ruby>共有<rt>きょうゆう</rt></ruby>フォルダに<ruby>入<rt>い</rt></ruby>れること',
          '<ruby>来週<rt>らいしゅう</rt></ruby><ruby>火曜日<rt>かようび</rt></ruby>の<ruby>取引<rt>とりひき</rt></ruby><ruby>先<rt>さき</rt></ruby>との<ruby>緊急<rt>きんきゅう</rt></ruby><ruby>打<rt>う</rt></ruby>ち<ruby>合<rt>あ</rt></ruby>わせに<ruby>全員<rt>ぜんいん</rt></ruby>で<ruby>同行<rt>どうこう</rt></ruby>すること',
          '<ruby>新<rt>あたら</rt></ruby>しい<ruby>水曜日<rt>すいようび</rt></ruby>の<ruby>日程<rt>にってい</rt></ruby>に<ruby>出席<rt>しゅっせき</rt></ruby>できる<ruby>人<rt>ひと</rt></ruby>は<ruby>今週中<rt>こんしゅうじゅう</rt></ruby>に<ruby>返信<rt>へんしん</rt></ruby>すること',
          '<ruby>火曜日<rt>かようび</rt></ruby>の<ruby>午後<rt>ごご</rt></ruby>までに3<ruby>階<rt>かい</rt></ruby><ruby>以外<rt>いがい</rt></ruby>の<ruby>会議<rt>かいぎ</rt></ruby><ruby>室<rt>しつ</rt></ruby>を<ruby>新<rt>あたら</rt></ruby>しく<ruby>予約<rt>よやく</rt></ruby>すること',
        ],
        a: 0,
        d: '<ruby>資料<rt>しりょう</rt></ruby>は<ruby>前日<rt>ぜんじつ</rt></ruby>の<ruby>夕方<rt>ゆうがた</rt></ruby>までに<ruby>共有<rt>きょうゆう</rt></ruby>フォルダへアップロード = mengunggah materi ke folder bersama sebelum sore hari sebelumnya (Selasa sore).',
      },
      {
        type: 'detail',
        q: '<ruby>会議<rt>かいぎ</rt></ruby>の<ruby>変更<rt>へんこう</rt></ruby><ruby>内容<rt>ないよう</rt></ruby>として<ruby>正<rt>ただ</rt></ruby>しいのはどれですか。',
        opts: [
          '<ruby>開催<rt>かいさい</rt></ruby>の<ruby>日時<rt>にちじ</rt></ruby>は<ruby>変<rt>か</rt></ruby>わらず、<ruby>場所<rt>ばしょ</rt></ruby>だけが3<ruby>階<rt>かい</rt></ruby>B<ruby>室<rt>しつ</rt></ruby>に<ruby>変<rt>か</rt></ruby>わった',
          '<ruby>日時<rt>にちじ</rt></ruby>が<ruby>水曜<rt>すいよう</rt></ruby><ruby>午前<rt>ごぜん</rt></ruby>10<ruby>時<rt>じ</rt></ruby>に<ruby>変<rt>か</rt></ruby>わり、<ruby>場所<rt>ばしょ</rt></ruby>は<ruby>同<rt>おな</rt></ruby>じである',
          '<ruby>取引<rt>とりひき</rt></ruby><ruby>先<rt>さき</rt></ruby>との<ruby>緊急<rt>きんきゅう</rt></ruby><ruby>対応<rt>たいおう</rt></ruby>のため<ruby>会議<rt>かいぎ</rt></ruby><ruby>自体<rt>じたい</rt></ruby>が<ruby>来週<rt>らいしゅう</rt></ruby><ruby>中止<rt>ちゅうし</rt></ruby>になった',
          '<ruby>会議<rt>かいぎ</rt></ruby>の<ruby>開始<rt>かいし</rt></ruby><ruby>日時<rt>にちじ</rt></ruby>と3<ruby>階<rt>かい</rt></ruby>の<ruby>会場<rt>かいじょう</rt></ruby>の<ruby>両方<rt>りょうほう</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きく<ruby>変更<rt>へんこう</rt></ruby>された',
        ],
        a: 1,
        d: '<ruby>水曜日<rt>すいようび</rt></ruby>の<ruby>午前<rt>ごぜん</rt></ruby>10<ruby>時<rt>じ</rt></ruby>に<ruby>変更<rt>へんこう</rt></ruby> dan <ruby>会議<rt>かいぎ</rt></ruby><ruby>室<rt>しつ</rt></ruby>は<ruby>変<rt>か</rt></ruby>わらず3<ruby>階<rt>かい</rt></ruby>のB<ruby>室<rt>しつ</rt></ruby> = hanya waktu berubah, ruangan tetap sama.',
      },
    ],
  },
  {
    id: 'r8',
    lv: 'Pendek',
    kind: 'Esai Singkat',
    title: 'メモを取る習慣の効果',
    titleRuby: 'メモを<ruby>取<rt>と</rt></ruby>る<ruby>習慣<rt>しゅうかん</rt></ruby>の<ruby>効果<rt>こうか</rt></ruby>',
    paras: [
      '<ruby>仕事<rt>しごと</rt></ruby>や<ruby>勉強<rt>べんきょう</rt></ruby>で「メモを<ruby>取<rt>と</rt></ruby>れ」とよく<ruby>言<rt>い</rt></ruby>われるが、ただ<ruby>言<rt>い</rt></ruby>われたことをそのまま<ruby>書<rt>か</rt></ruby>き<ruby>写<rt>うつ</rt></ruby>すだけでは<ruby>効果<rt>こうか</rt></ruby>が<ruby>薄<rt>うす</rt></ruby>い。<ruby>大切<rt>たいせつ</rt></ruby>なのは、<ruby>話<rt>はなし</rt></ruby>を<ruby>聞<rt>き</rt></ruby>きながら<ruby>自分<rt>じぶん</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>で<ruby>要点<rt>ようてん</rt></ruby>を<ruby>整理<rt>せいり</rt></ruby>することである。そうすることで、<ruby>頭<rt>あたま</rt></ruby>の<ruby>中<rt>なか</rt></ruby>で<ruby>情報<rt>じょうほう</rt></ruby>が<ruby>自然<rt>しぜん</rt></ruby>と<ruby>構造化<rt>こうぞうか</rt></ruby>され、<ruby>記憶<rt>きおく</rt></ruby>にも<ruby>定着<rt>ていちゃく</rt></ruby>しやすくなる。また、<ruby>後<rt>あと</rt></ruby>で<ruby>見返<rt>みかえ</rt></ruby>したときに<ruby>疑問点<rt>ぎもんてん</rt></ruby>が<ruby>見<rt>み</rt></ruby>つかり、<ruby>次<rt>つぎ</rt></ruby>の<ruby>行動<rt>こうどう</rt></ruby>にもつながりやすい。',
    ],
    qs: [
      {
        type: 'mainidea',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>考<rt>かんが</rt></ruby>える<ruby>効果<rt>こうか</rt></ruby><ruby>的<rt>てき</rt></ruby>なメモの<ruby>取<rt>と</rt></ruby>り<ruby>方<rt>かた</rt></ruby>はどれですか。',
        opts: [
          '<ruby>一度<rt>いちど</rt></ruby><ruby>書<rt>か</rt></ruby>いたメモは<ruby>見返<rt>みかえ</rt></ruby>さずにすぐ<ruby>捨<rt>す</rt></ruby>てる',
          '<ruby>相手<rt>あいて</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>をそのまま<ruby>一<rt>いち</rt></ruby><ruby>字<rt>じ</rt></ruby><ruby>一句<rt>いっく</rt></ruby><ruby>記録<rt>きろく</rt></ruby>していく',
          '<ruby>話<rt>はなし</rt></ruby>を<ruby>聞<rt>き</rt></ruby>きながら<ruby>自分<rt>じぶん</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>で<ruby>要点<rt>ようてん</rt></ruby>をまとめる',
          '<ruby>話<rt>はなし</rt></ruby>が<ruby>終<rt>お</rt></ruby>わってから<ruby>記憶<rt>きおく</rt></ruby>を<ruby>頼<rt>たよ</rt></ruby>りに<ruby>書<rt>か</rt></ruby>き<ruby>出<rt>だ</rt></ruby>していく',
        ],
        a: 2,
        d: '<ruby>大切<rt>たいせつ</rt></ruby>なのは、<ruby>話<rt>はなし</rt></ruby>を<ruby>聞<rt>き</rt></ruby>きながら<ruby>自分<rt>じぶん</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>で<ruby>要点<rt>ようてん</rt></ruby>を<ruby>整理<rt>せいり</rt></ruby>すること = merangkum poin penting dengan kata-kata sendiri sambil mendengar.',
      },
    ],
  },
  {
    id: 'r9',
    lv: 'Pendek',
    kind: 'Pemberitahuan Layanan',
    title: '宅配ロッカー利用のご案内',
    titleRuby: '<ruby>宅配<rt>たくはい</rt></ruby>ロッカー<ruby>利用<rt>りよう</rt></ruby>のご<ruby>案内<rt>あんない</rt></ruby>',
    paras: [
      '<ruby>住民<rt>じゅうみん</rt></ruby>の<ruby>皆様<rt>みなさま</rt></ruby>へ。1<ruby>階<rt>かい</rt></ruby>エントランスの<ruby>宅配<rt>たくはい</rt></ruby>ロッカーですが、<ruby>最近<rt>さいきん</rt></ruby>、<ruby>荷物<rt>にもつ</rt></ruby>が<ruby>長期間<rt>ちょうきかん</rt></ruby><ruby>放置<rt>ほうち</rt></ruby>され、<ruby>他<rt>ほか</rt></ruby>の<ruby>方<rt>かた</rt></ruby>が<ruby>利用<rt>りよう</rt></ruby>できないケースが<ruby>増<rt>ふ</rt></ruby>えています。<ruby>今後<rt>こんご</rt></ruby>は、<ruby>配達<rt>はいたつ</rt></ruby><ruby>完了<rt>かんりょう</rt></ruby>から<ruby>3日以内<rt>みっかいない</rt></ruby>にお<ruby>受<rt>う</rt></ruby>け<ruby>取<rt>と</rt></ruby>りいただくようご<ruby>協力<rt>きょうりょく</rt></ruby>をお<ruby>願<rt>ねが</rt></ruby>いします。<ruby>4日目<rt>よっかめ</rt></ruby>を<ruby>過<rt>す</rt></ruby>ぎても<ruby>受<rt>う</rt></ruby>け<ruby>取<rt>と</rt></ruby>りがない<ruby>場合<rt>ばあい</rt></ruby>は、<ruby>管理室<rt>かんりしつ</rt></ruby>にて<ruby>一時<rt>いちじ</rt></ruby><ruby>保管<rt>ほかん</rt></ruby>いたします。なお、<ruby>生鮮食品<rt>せいせんしょくひん</rt></ruby>は<ruby>保管<rt>ほかん</rt></ruby>できませんのでご<ruby>注意<rt>ちゅうい</rt></ruby>ください。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>荷物<rt>にもつ</rt></ruby>を<ruby>4日<rt>よっか</rt></ruby><ruby>以上<rt>いじょう</rt></ruby>ロッカーに<ruby>入<rt>い</rt></ruby>れたままにするとどうなりますか。',
        opts: [
          'ロッカーの<ruby>利用<rt>りよう</rt></ruby><ruby>資格<rt>しかく</rt></ruby>が1か<ruby>月<rt>げつ</rt></ruby><ruby>停止<rt>ていし</rt></ruby>される',
          '<ruby>毎日<rt>まいにち</rt></ruby><ruby>延滞<rt>えんたい</rt></ruby><ruby>料金<rt>りょうきん</rt></ruby>が<ruby>請求<rt>せいきゅう</rt></ruby>される',
          '<ruby>配達<rt>はいたつ</rt></ruby><ruby>業者<rt>ぎょうしゃ</rt></ruby>に<ruby>自動<rt>じどう</rt></ruby>で<ruby>返送<rt>へんそう</rt></ruby>される',
          '<ruby>管理<rt>かんり</rt></ruby><ruby>室<rt>しつ</rt></ruby>に<ruby>移<rt>うつ</rt></ruby>されて<ruby>一時<rt>いちじ</rt></ruby><ruby>保管<rt>ほかん</rt></ruby>される',
        ],
        a: 3,
        d: '<ruby>4日<rt>よっか</rt></ruby><ruby>目<rt>め</rt></ruby>を<ruby>過<rt>す</rt></ruby>ぎても<ruby>受<rt>う</rt></ruby>け<ruby>取<rt>と</rt></ruby>りがない<ruby>場合<rt>ばあい</rt></ruby>は、<ruby>管理<rt>かんり</rt></ruby><ruby>室<rt>しつ</rt></ruby>にて<ruby>一時<rt>いちじ</rt></ruby><ruby>保管<rt>ほかん</rt></ruby>いたします = disimpan sementara di ruang pengelola.',
      },
    ],
  },
  {
    id: 'r10',
    lv: 'Pendek',
    kind: 'Kolom Opini',
    title: '「すぐ調べる」癖の落とし穴',
    titleRuby: '「すぐ<ruby>調<rt>しら</rt></ruby>べる」<ruby>癖<rt>くせ</rt></ruby>の<ruby>落<rt>お</rt></ruby>とし<ruby>穴<rt>あな</rt></ruby>',
    paras: [
      'スマートフォンのおかげで、<ruby>分<rt>わ</rt></ruby>からない<ruby>言葉<rt>ことば</rt></ruby>や<ruby>疑問<rt>ぎもん</rt></ruby>を<ruby>数秒<rt>すうびょう</rt></ruby>で<ruby>検索<rt>けんさく</rt></ruby>できるようになった。<ruby>確<rt>たし</rt></ruby>かに<ruby>便利<rt>べんり</rt></ruby>だが、<ruby>少<rt>すこ</rt></ruby>しも<ruby>自分<rt>じぶん</rt></ruby>で<ruby>考<rt>かんが</rt></ruby>えずにすぐ<ruby>答<rt>こた</rt></ruby>えを<ruby>見<rt>み</rt></ruby>る<ruby>習慣<rt>しゅうかん</rt></ruby>がつくと、<ruby>記憶<rt>きおく</rt></ruby>に<ruby>残<rt>のこ</rt></ruby>りにくいばかりか、<ruby>推測<rt>すいそく</rt></ruby>する<ruby>力<rt>ちから</rt></ruby>も<ruby>衰<rt>おとろ</rt></ruby>えてしまう。<ruby>検索<rt>けんさく</rt></ruby>する<ruby>前<rt>まえ</rt></ruby>に、<ruby>十秒<rt>じゅうびょう</rt></ruby>だけでも「たぶんこういう<ruby>意味<rt>いみ</rt></ruby>ではないか」と<ruby>予想<rt>よそう</rt></ruby>してみるだけで、<ruby>学<rt>まな</rt></ruby>びの<ruby>質<rt>しつ</rt></ruby>は<ruby>大<rt>おお</rt></ruby>きく<ruby>変<rt>か</rt></ruby>わる。',
    ],
    qs: [
      {
        type: 'mainidea',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>勧<rt>すす</rt></ruby>めていることは<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>検索<rt>けんさく</rt></ruby>する<ruby>前<rt>まえ</rt></ruby>に<ruby>少<rt>すこ</rt></ruby>しだけ<ruby>自分<rt>じぶん</rt></ruby>で<ruby>答<rt>こた</rt></ruby>えを<ruby>予想<rt>よそう</rt></ruby>してみること',
          '<ruby>記憶<rt>きおく</rt></ruby>に<ruby>残<rt>のこ</rt></ruby>すため<ruby>紙<rt>かみ</rt></ruby>の<ruby>辞書<rt>じしょ</rt></ruby>を<ruby>使<rt>つか</rt></ruby>って<ruby>単語<rt>たんご</rt></ruby>を<ruby>調<rt>しら</rt></ruby>べること',
          '<ruby>分<rt>わ</rt></ruby>からない<ruby>言葉<rt>ことば</rt></ruby>は<ruby>検索<rt>けんさく</rt></ruby>せず<ruby>後回<rt>あとまわ</rt></ruby>しにしておくこと',
          '<ruby>推測<rt>すいそく</rt></ruby>する<ruby>力<rt>ちから</rt></ruby>を<ruby>鍛<rt>きた</rt></ruby>えるためスマホでの<ruby>検索<rt>けんさく</rt></ruby>を<ruby>完全<rt>かんぜん</rt></ruby>にやめること',
        ],
        a: 0,
        d: '<ruby>検索<rt>けんさく</rt></ruby>する<ruby>前<rt>まえ</rt></ruby>に、<ruby>十<rt>じゅう</rt></ruby><ruby>秒<rt>びょう</rt></ruby>だけでも<ruby>予想<rt>よそう</rt></ruby>してみるだけで<ruby>学<rt>まな</rt></ruby>びの<ruby>質<rt>しつ</rt></ruby>は<ruby>大<rt>おお</rt></ruby>きく<ruby>変<rt>か</rt></ruby>わる = menebak sejenak sebelum mencari.',
      },
    ],
  },
  {
    id: 'r11',
    lv: 'Pendek',
    kind: 'Surat Undangan',
    title: '地域清掃ボランティア募集',
    titleRuby: '<ruby>地域<rt>ちいき</rt></ruby><ruby>清掃<rt>せいそう</rt></ruby>ボランティア<ruby>募集<rt>ぼしゅう</rt></ruby>',
    paras: [
      '<ruby>今月<rt>こんげつ</rt></ruby><ruby>24日<rt>にじゅうよっか</rt></ruby>（<ruby>日<rt>にち</rt></ruby>）<ruby>午前<rt>ごぜん</rt></ruby>9<ruby>時<rt>じ</rt></ruby>より、<ruby>河川敷<rt>かせんじき</rt></ruby>の<ruby>清掃<rt>せいそう</rt></ruby><ruby>活動<rt>かつどう</rt></ruby>を<ruby>実施<rt>じっし</rt></ruby>します。<ruby>軍手<rt>ぐんて</rt></ruby>やゴミ<ruby>袋<rt>ぶくろ</rt></ruby>は<ruby>主催者<rt>しゅさいしゃ</rt></ruby>で<ruby>用意<rt>ようい</rt></ruby>しますので、<ruby>汚<rt>よご</rt></ruby>れてもよい<ruby>服装<rt>ふくそう</rt></ruby>と<ruby>飲<rt>の</rt></ruby>み<ruby>物<rt>もの</rt></ruby>をご<ruby>持参<rt>じさん</rt></ruby>ください。<ruby>小雨<rt>こさめ</rt></ruby>の<ruby>場合<rt>ばあい</rt></ruby>は<ruby>決行<rt>けっこう</rt></ruby>しますが、<ruby>大雨<rt>おおあめ</rt></ruby><ruby>警報<rt>けいほう</rt></ruby>が<ruby>出<rt>で</rt></ruby>た<ruby>場合<rt>ばあい</rt></ruby>は<ruby>中止<rt>ちゅうし</rt></ruby>とし、<ruby>当日<rt>とうじつ</rt></ruby><ruby>朝<rt>あさ</rt></ruby>7<ruby>時<rt>じ</rt></ruby>までに<ruby>市<rt>し</rt></ruby>のホームページでお<ruby>知<rt>し</rt></ruby>らせします。<ruby>事前<rt>じぜん</rt></ruby><ruby>申込<rt>もうしこみ</rt></ruby>は<ruby>不要<rt>ふよう</rt></ruby>です。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>参加<rt>さんか</rt></ruby>する<ruby>人<rt>ひと</rt></ruby>が<ruby>自分<rt>じぶん</rt></ruby>で<ruby>用意<rt>ようい</rt></ruby>する<ruby>必要<rt>ひつよう</rt></ruby>があるものはどれですか。',
        opts: [
          '<ruby>事前<rt>じぜん</rt></ruby><ruby>申込<rt>もうしこみ</rt></ruby><ruby>書<rt>しょ</rt></ruby>と<ruby>身分<rt>みぶん</rt></ruby><ruby>証明<rt>しょうめい</rt></ruby><ruby>書<rt>しょ</rt></ruby>',
          '<ruby>汚<rt>よご</rt></ruby>れてもいい<ruby>服装<rt>ふくそう</rt></ruby>と<ruby>飲<rt>の</rt></ruby>み<ruby>物<rt>もの</rt></ruby>',
          '<ruby>雨具<rt>あまぐ</rt></ruby>と<ruby>清掃<rt>せいそう</rt></ruby><ruby>用<rt>よう</rt></ruby>の<ruby>道具<rt>どうぐ</rt></ruby><ruby>一式<rt>いっしき</rt></ruby>',
          '<ruby>清掃<rt>せいそう</rt></ruby><ruby>用<rt>よう</rt></ruby>の<ruby>軍手<rt>ぐんて</rt></ruby>とゴミ<ruby>袋<rt>ぶくろ</rt></ruby>',
        ],
        a: 1,
        d: '<ruby>軍手<rt>ぐんて</rt></ruby>やゴミ<ruby>袋<rt>ぶくろ</rt></ruby>は<ruby>主催<rt>しゅさい</rt></ruby><ruby>者<rt>しゃ</rt></ruby>で<ruby>用意<rt>ようい</rt></ruby>します、<ruby>汚<rt>よご</rt></ruby>れてもよい<ruby>服装<rt>ふくそう</rt></ruby>と<ruby>飲<rt>の</rt></ruby>み<ruby>物<rt>もの</rt></ruby>をご<ruby>持参<rt>じさん</rt></ruby>ください。',
      },
    ],
  },
  {
    id: 'r12',
    lv: 'Pendek',
    kind: 'Artikel Budaya Kerja',
    title: '雑談が生み出すチームの信頼',
    titleRuby: '<ruby>雑談<rt>ざつだん</rt></ruby>が<ruby>生<rt>う</rt></ruby>み<ruby>出<rt>だ</rt></ruby>すチームの<ruby>信頼<rt>しんらい</rt></ruby>',
    paras: [
      'リモートワークが<ruby>普及<rt>ふきゅう</rt></ruby>し、<ruby>会議<rt>かいぎ</rt></ruby>で<ruby>要件<rt>ようけん</rt></ruby>だけを<ruby>効率的<rt>こうりつてき</rt></ruby>に<ruby>話<rt>はな</rt></ruby>す<ruby>場面<rt>ばめん</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えた。しかし、<ruby>一見<rt>いっけん</rt></ruby><ruby>無駄<rt>むだ</rt></ruby>に<ruby>見<rt>み</rt></ruby>える<ruby>会議<rt>かいぎ</rt></ruby><ruby>前後<rt>ぜんご</rt></ruby>の<ruby>短<rt>みじか</rt></ruby>い<ruby>雑談<rt>ざつだん</rt></ruby>こそが、<ruby>心理的<rt>しんりてき</rt></ruby><ruby>安全性<rt>あんぜんせい</rt></ruby>を<ruby>高<rt>たか</rt></ruby>める<ruby>役割<rt>やくわり</rt></ruby>を<ruby>果<rt>は</rt></ruby>たしている。<ruby>日頃<rt>ひごろ</rt></ruby>から<ruby>気軽<rt>きがる</rt></ruby>に<ruby>話<rt>はな</rt></ruby>せる<ruby>関係<rt>かんけい</rt></ruby>があれば、トラブルが<ruby>起<rt>お</rt></ruby>きたときにも<ruby>早<rt>はや</rt></ruby>めに<ruby>相談<rt>そうだん</rt></ruby>しやすくなり、<ruby>結果的<rt>けっかてき</rt></ruby>に<ruby>仕事<rt>しごと</rt></ruby>の<ruby>生産性<rt>せいさんせい</rt></ruby>も<ruby>上<rt>あ</rt></ruby>がる。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>は<ruby>職場<rt>しょくば</rt></ruby>での<ruby>雑談<rt>ざつだん</rt></ruby>についてどう<ruby>考<rt>かんが</rt></ruby>えていますか。',
        opts: [
          '<ruby>会議<rt>かいぎ</rt></ruby>の<ruby>進行<rt>しんこう</rt></ruby>を<ruby>遅<rt>おく</rt></ruby>らせ<ruby>時間<rt>じかん</rt></ruby>を<ruby>奪<rt>うば</rt></ruby>うためなるべく<ruby>控<rt>ひか</rt></ruby>えたいものだ',
          '<ruby>対面<rt>たいめん</rt></ruby><ruby>勤務<rt>きんむ</rt></ruby>のオフィスでは<ruby>意味<rt>いみ</rt></ruby>があるがオンラインでは<ruby>不要<rt>ふよう</rt></ruby>だ',
          '<ruby>信頼<rt>しんらい</rt></ruby><ruby>関係<rt>かんけい</rt></ruby>を<ruby>築<rt>きず</rt></ruby>き、<ruby>問題<rt>もんだい</rt></ruby><ruby>発生<rt>はっせい</rt></ruby><ruby>時<rt>じ</rt></ruby>の<ruby>早期<rt>そうき</rt></ruby><ruby>相談<rt>そうだん</rt></ruby>や<ruby>生産<rt>せいさん</rt></ruby><ruby>性<rt>せい</rt></ruby><ruby>向上<rt>こうじょう</rt></ruby>に<ruby>役立<rt>やくだ</rt></ruby>つ',
          '<ruby>配属<rt>はいぞく</rt></ruby><ruby>直後<rt>ちょくご</rt></ruby>の<ruby>新入<rt>しんにゅう</rt></ruby><ruby>社員<rt>しゃいん</rt></ruby>の<ruby>緊張<rt>きんちょう</rt></ruby>をほぐす<ruby>場面<rt>ばめん</rt></ruby>に<ruby>限<rt>かぎ</rt></ruby>って<ruby>行<rt>おこな</rt></ruby>うものだ',
        ],
        a: 2,
        d: '<ruby>雑談<rt>ざつだん</rt></ruby>は<ruby>心理<rt>しんり</rt></ruby><ruby>的<rt>てき</rt></ruby><ruby>安全<rt>あんぜん</rt></ruby><ruby>性<rt>せい</rt></ruby>を<ruby>高<rt>たか</rt></ruby>め、トラブル<ruby>時<rt>じ</rt></ruby>に<ruby>早<rt>はや</rt></ruby>めに<ruby>相談<rt>そうだん</rt></ruby>しやすくなり、<ruby>結果<rt>けっか</rt></ruby><ruby>的<rt>てき</rt></ruby>に<ruby>生産<rt>せいさん</rt></ruby><ruby>性<rt>せい</rt></ruby>も<ruby>上<rt>あ</rt></ruby>がる。',
      },
    ],
  },

  // ===== MENENGAH (6 tambahan + 2 asli = 8) =====
  {
    id: 'r13',
    lv: 'Menengah',
    kind: 'Artikel Ekonomi & Sosial',
    title: '食品ロス削減と「てまえどり」運動',
    titleRuby: '<ruby>食品<rt>しょくひん</rt></ruby>ロス<ruby>削減<rt>さくげん</rt></ruby>と「てまえどり」<ruby>運動<rt>うんどう</rt></ruby>',
    paras: [
      '<ruby>日本<rt>にほん</rt></ruby>では、まだ<ruby>食<rt>た</rt></ruby>べられるのに<ruby>捨<rt>す</rt></ruby>てられてしまう「<ruby>食品<rt>しょくひん</rt></ruby>ロス」が<ruby>深刻<rt>しんこく</rt></ruby>な<ruby>社会<rt>しゃかい</rt></ruby><ruby>問題<rt>もんだい</rt></ruby>となっている。スーパーやコンビニエンスストアでは、<ruby>客<rt>きゃく</rt></ruby>が<ruby>賞味期限<rt>しょうみきげん</rt></ruby>の<ruby>長<rt>なが</rt></ruby>い<ruby>商品<rt>しょうひん</rt></ruby>を<ruby>求<rt>もと</rt></ruby>めて<ruby>棚<rt>たな</rt></ruby>の<ruby>奥<rt>おく</rt></ruby>から<ruby>取<rt>と</rt></ruby>る<ruby>傾向<rt>けいこう</rt></ruby>が<ruby>強<rt>つよ</rt></ruby>く、その<ruby>結果<rt>けっか</rt></ruby>、<ruby>手前<rt>てまえ</rt></ruby>に<ruby>並<rt>なら</rt></ruby>べられた<ruby>期限<rt>きげん</rt></ruby>の<ruby>近<rt>ちか</rt></ruby>い<ruby>商品<rt>しょうひん</rt></ruby>が<ruby>売<rt>う</rt></ruby>れ<ruby>残<rt>のこ</rt></ruby>って<ruby>廃棄<rt>はいき</rt></ruby>されることが<ruby>多<rt>おお</rt></ruby>い。',
      'この<ruby>状況<rt>じょうきょう</rt></ruby>を<ruby>改善<rt>かいぜん</rt></ruby>するため、<ruby>近年<rt>きんねん</rt></ruby><ruby>広<rt>ひろ</rt></ruby>がっているのが「てまえどり」と<ruby>呼<rt>よ</rt></ruby>ばれる<ruby>取組<rt>とりく</rt></ruby>みである。すぐ<ruby>食<rt>た</rt></ruby>べる<ruby>予定<rt>よてい</rt></ruby>の<ruby>食品<rt>しょくひん</rt></ruby>については、<ruby>棚<rt>たな</rt></ruby>の<ruby>奥<rt>おく</rt></ruby>ではなく<ruby>手前<rt>てまえ</rt></ruby>から<ruby>選<rt>えら</rt></ruby>ぶように<ruby>呼<rt>よ</rt></ruby>びかけるものだ。<ruby>店舗側<rt>てんぽがわ</rt></ruby>も、<ruby>期限<rt>きげん</rt></ruby>が<ruby>近<rt>ちか</rt></ruby>い<ruby>商品<rt>しょうひん</rt></ruby>にポイント<ruby>付与<rt>ふよ</rt></ruby>や<ruby>割引<rt>わりびき</rt></ruby>シールを<ruby>付<rt>つ</rt></ruby>けるなど、<ruby>消費者<rt>しょうひしゃ</rt></ruby>にとってメリットのある<ruby>工夫<rt>くふう</rt></ruby>を<ruby>進<rt>すす</rt></ruby>めている。',
      'もちろん、<ruby>数日<rt>すうじつ</rt></ruby><ruby>保存<rt>ほぞん</rt></ruby>してから<ruby>食<rt>た</rt></ruby>べる<ruby>場合<rt>ばあい</rt></ruby>に<ruby>期限<rt>きげん</rt></ruby>の<ruby>長<rt>なが</rt></ruby>いものを<ruby>選<rt>えら</rt></ruby>ぶのは<ruby>自然<rt>しぜん</rt></ruby>な<ruby>行動<rt>こうどう</rt></ruby>であり、すべてを<ruby>手前<rt>てまえ</rt></ruby>から<ruby>取<rt>と</rt></ruby>る<ruby>必要<rt>ひつよう</rt></ruby>はない。<ruby>重要<rt>じゅうよう</rt></ruby>なのは、「いつ<ruby>食<rt>た</rt></ruby>べるか」を<ruby>意識<rt>いしき</rt></ruby>して<ruby>買<rt>か</rt></ruby>い<ruby>物<rt>もの</rt></ruby>をする<ruby>小<rt>ちい</rt></ruby>さな<ruby>配慮<rt>はいりょ</rt></ruby>の<ruby>積<rt>つ</rt></ruby>み<ruby>重<rt>かさ</rt></ruby>ねなのである。',
    ],
    qs: [
      {
        type: 'alasan',
        q: '「てまえどり」<ruby>運動<rt>うんどう</rt></ruby>が<ruby>始<rt>はじ</rt></ruby>まった<ruby>主<rt>おも</rt></ruby>な<ruby>背景<rt>はいけい</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>店舗<rt>てんぽ</rt></ruby>のスタッフが<ruby>新<rt>あたら</rt></ruby>しい<ruby>商品<rt>しょうひん</rt></ruby>を<ruby>棚<rt>たな</rt></ruby>の<ruby>奥<rt>おく</rt></ruby>まで<ruby>並<rt>なら</rt></ruby>べる<ruby>補充<rt>ほじゅう</rt></ruby><ruby>作業<rt>さぎょう</rt></ruby>の<ruby>負担<rt>ふたん</rt></ruby>を<ruby>減<rt>へ</rt></ruby>らすため',
          '<ruby>国<rt>くに</rt></ruby>の<ruby>新<rt>あたら</rt></ruby>しい<ruby>環境<rt>かんきょう</rt></ruby><ruby>政策<rt>せいさく</rt></ruby>により<ruby>食品<rt>しょくひん</rt></ruby>の<ruby>賞味<rt>しょうみ</rt></ruby><ruby>期限<rt>きげん</rt></ruby>を<ruby>法律<rt>ほうりつ</rt></ruby>で<ruby>短<rt>みじか</rt></ruby>くすることが<ruby>決<rt>き</rt></ruby>まったから',
          '<ruby>消費<rt>しょうひ</rt></ruby><ruby>期限<rt>きげん</rt></ruby>が<ruby>近<rt>ちか</rt></ruby>い<ruby>食品<rt>しょくひん</rt></ruby>に<ruby>毎回<rt>まいかい</rt></ruby><ruby>貼<rt>は</rt></ruby>る<ruby>割引<rt>わりびき</rt></ruby>シールの<ruby>印刷<rt>いんさつ</rt></ruby>コストと<ruby>手間<rt>てま</rt></ruby>を<ruby>削減<rt>さくげん</rt></ruby>するため',
          '<ruby>消費<rt>しょうひ</rt></ruby><ruby>者<rt>しゃ</rt></ruby>が<ruby>棚<rt>たな</rt></ruby>の<ruby>奥<rt>おく</rt></ruby>から<ruby>商品<rt>しょうひん</rt></ruby>を<ruby>取<rt>と</rt></ruby>るため、<ruby>手前<rt>てまえ</rt></ruby>の<ruby>期限<rt>きげん</rt></ruby>が<ruby>近<rt>ちか</rt></ruby>い<ruby>食品<rt>しょくひん</rt></ruby>が<ruby>廃棄<rt>はいき</rt></ruby>されやすいから',
        ],
        a: 3,
        d: 'Paragraf 1 menjelaskan pembeli cenderung mengambil dari bagian belakang rak sehingga barang di depan sering tidak terjual dan terbuang.',
      },
      {
        type: 'mainidea',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>の<ruby>主張<rt>しゅちょう</rt></ruby>に<ruby>最<rt>もっと</rt></ruby>も<ruby>近<rt>ちか</rt></ruby>いものはどれですか。',
        opts: [
          '<ruby>食<rt>た</rt></ruby>べるタイミングを<ruby>意識<rt>いしき</rt></ruby>し、すぐ<ruby>食<rt>た</rt></ruby>べる<ruby>物<rt>もの</rt></ruby>は<ruby>手前<rt>てまえ</rt></ruby>から<ruby>選<rt>えら</rt></ruby>ぶ<ruby>配慮<rt>はいりょ</rt></ruby>が<ruby>大切<rt>たいせつ</rt></ruby>だ',
          '<ruby>店舗<rt>てんぽ</rt></ruby>が<ruby>用意<rt>ようい</rt></ruby>する<ruby>割引<rt>わりびき</rt></ruby>シールやポイント<ruby>付<rt>つ</rt></ruby>き<ruby>商品<rt>しょうひん</rt></ruby>を<ruby>選<rt>えら</rt></ruby>ぶのが<ruby>環境<rt>かんきょう</rt></ruby>に<ruby>優<rt>やさ</rt></ruby>しい',
          '<ruby>数日<rt>すうじつ</rt></ruby><ruby>保存<rt>ほぞん</rt></ruby>する<ruby>予定<rt>よてい</rt></ruby>でも<ruby>例外<rt>れいがい</rt></ruby>なく<ruby>棚<rt>たな</rt></ruby>の<ruby>手前<rt>てまえ</rt></ruby>から<ruby>商品<rt>しょうひん</rt></ruby>を<ruby>取<rt>と</rt></ruby>る<ruby>習慣<rt>しゅうかん</rt></ruby>が<ruby>望<rt>のぞ</rt></ruby>ましい',
          '<ruby>食品<rt>しょくひん</rt></ruby>ロスは<ruby>店<rt>みせ</rt></ruby><ruby>側<rt>がわ</rt></ruby>の<ruby>過剰<rt>かじょう</rt></ruby><ruby>発注<rt>はっちゅう</rt></ruby>が<ruby>原因<rt>げんいん</rt></ruby>で、<ruby>消費<rt>しょうひ</rt></ruby><ruby>者<rt>しゃ</rt></ruby>にできる<ruby>対策<rt>たいさく</rt></ruby>はない',
        ],
        a: 0,
        d: 'Paragraf 3 menegaskan tidak harus selalu dari depan; yang penting mempertimbangkan kapan makanan akan dimakan.',
      },
    ],
  },
  {
    id: 'r14',
    lv: 'Menengah',
    kind: 'Psikologi Belajar',
    title: '忘れることは記憶の敵ではない',
    titleRuby: '<ruby>忘<rt>わす</rt></ruby>れることは<ruby>記憶<rt>きおく</rt></ruby>の<ruby>敵<rt>てき</rt></ruby>ではない',
    paras: [
      '<ruby>語学<rt>ごがく</rt></ruby>を<ruby>学<rt>まな</rt></ruby>ぶ<ruby>人<rt>ひと</rt></ruby>の<ruby>多<rt>おお</rt></ruby>くは、「せっかく<ruby>覚<rt>おぼ</rt></ruby>えた<ruby>単語<rt>たんご</rt></ruby>をすぐ<ruby>忘<rt>わす</rt></ruby>れてしまう」と<ruby>悩<rt>なや</rt></ruby>む。しかし、<ruby>認知<rt>にんち</rt></ruby><ruby>心理学<rt>しんりがく</rt></ruby>の<ruby>研究<rt>けんきゅう</rt></ruby>によれば、<ruby>忘<rt>わす</rt></ruby>れかけた<ruby>頃<rt>ころ</rt></ruby>にもう<ruby>一度<rt>いちど</rt></ruby><ruby>思<rt>おも</rt></ruby>い<ruby>出<rt>だ</rt></ruby>そうと<ruby>努力<rt>どりょく</rt></ruby>するプロセスこそが、<ruby>長期<rt>ちょうき</rt></ruby><ruby>記憶<rt>きおく</rt></ruby>を<ruby>強化<rt>きょうか</rt></ruby>する<ruby>鍵<rt>かぎ</rt></ruby>になるという。',
      '<ruby>例<rt>たと</rt></ruby>えば、<ruby>同<rt>おな</rt></ruby>じ<ruby>日<rt>ひ</rt></ruby>に<ruby>単語帳<rt>たんごちょう</rt></ruby>を10<ruby>回<rt>かい</rt></ruby><ruby>連続<rt>れんぞく</rt></ruby>で<ruby>読<rt>よ</rt></ruby>み<ruby>返<rt>かえ</rt></ruby>すよりも、1<ruby>日後<rt>にちご</rt></ruby>、<ruby>3日後<rt>みっかご</rt></ruby>、1<ruby>週間後<rt>しゅうかんご</rt></ruby>と<ruby>間隔<rt>かんかく</rt></ruby>を<ruby>空<rt>あ</rt></ruby>けて<ruby>復習<rt>ふくしゅう</rt></ruby>する<ruby>方<rt>ほう</rt></ruby>が、<ruby>最終的<rt>さいしゅうてき</rt></ruby>な<ruby>定着率<rt>ていちゃくりつ</rt></ruby>ははるかに<ruby>高<rt>たか</rt></ruby>い。これは「<ruby>分散<rt>ぶんさん</rt></ruby><ruby>効果<rt>こうか</rt></ruby>」と<ruby>呼<rt>よ</rt></ruby>ばれ、<ruby>脳<rt>のう</rt></ruby>が「<ruby>度々<rt>たびたび</rt></ruby><ruby>必要<rt>ひつよう</rt></ruby>になる<ruby>重要<rt>じゅうよう</rt></ruby>な<ruby>情報<rt>じょうほう</rt></ruby>だ」と<ruby>判断<rt>はんだん</rt></ruby>するためだと<ruby>説明<rt>せつめい</rt></ruby>されている。',
      'つまり、<ruby>忘却<rt>ぼうきゃく</rt></ruby>は<ruby>失敗<rt>しっぱい</rt></ruby>ではなく、<ruby>次<rt>つぎ</rt></ruby>の<ruby>復習<rt>ふくしゅう</rt></ruby>を<ruby>効果的<rt>こうかてき</rt></ruby>にするための<ruby>準備段階<rt>じゅんびだんかい</rt></ruby>なのだ。<ruby>忘<rt>わす</rt></ruby>れたことに<ruby>落<rt>お</rt></ruby>ち<ruby>込<rt>こ</rt></ruby>む<ruby>必要<rt>ひつよう</rt></ruby>はなく、むしろ「<ruby>今<rt>いま</rt></ruby>が<ruby>鍛<rt>きた</rt></ruby>えどきだ」と<ruby>前向<rt>まえむ</rt></ruby>きに<ruby>捉<rt>とら</rt></ruby>えるべきだろう。',
    ],
    qs: [
      {
        type: 'detail',
        q: '「<ruby>分散<rt>ぶんさん</rt></ruby><ruby>効果<rt>こうか</rt></ruby>」の<ruby>説明<rt>せつめい</rt></ruby>として<ruby>本文<rt>ほんぶん</rt></ruby>の<ruby>内容<rt>ないよう</rt></ruby>と<ruby>合<rt>あ</rt></ruby>っているのはどれですか。',
        opts: [
          '<ruby>同<rt>おな</rt></ruby>じ<ruby>日<rt>ひ</rt></ruby>に<ruby>単語<rt>たんご</rt></ruby><ruby>帳<rt>ちょう</rt></ruby>を10<ruby>回<rt>かい</rt></ruby><ruby>連続<rt>れんぞく</rt></ruby>で<ruby>読<rt>よ</rt></ruby>み<ruby>返<rt>かえ</rt></ruby>して<ruby>記憶<rt>きおく</rt></ruby>を<ruby>定着<rt>ていちゃく</rt></ruby>させる<ruby>方法<rt>ほうほう</rt></ruby>',
          '<ruby>間隔<rt>かんかく</rt></ruby>を<ruby>空<rt>あ</rt></ruby>けて<ruby>忘<rt>わす</rt></ruby>れかけた<ruby>頃<rt>ころ</rt></ruby>に<ruby>復習<rt>ふくしゅう</rt></ruby>する<ruby>方<rt>ほう</rt></ruby>が<ruby>長期<rt>ちょうき</rt></ruby><ruby>記憶<rt>きおく</rt></ruby>に<ruby>残<rt>のこ</rt></ruby>りやすい<ruby>現象<rt>げんしょう</rt></ruby>',
          '<ruby>一度<rt>いちど</rt></ruby><ruby>頭<rt>あたま</rt></ruby>から<ruby>忘<rt>わす</rt></ruby>れた<ruby>単語<rt>たんご</rt></ruby>は<ruby>改<rt>あらた</rt></ruby>めて<ruby>覚<rt>おぼ</rt></ruby>え<ruby>直<rt>なお</rt></ruby>すのが<ruby>難<rt>むずか</rt></ruby>しいという<ruby>脳<rt>のう</rt></ruby>の<ruby>仕組<rt>しく</rt></ruby>み',
          '<ruby>複数<rt>ふくすう</rt></ruby>の<ruby>外国<rt>がいこく</rt></ruby><ruby>語<rt>ご</rt></ruby>を<ruby>同<rt>おな</rt></ruby>じ<ruby>時期<rt>じき</rt></ruby>に<ruby>並行<rt>へいこう</rt></ruby>して<ruby>勉強<rt>べんきょう</rt></ruby>すると<ruby>記憶<rt>きおく</rt></ruby>が<ruby>混<rt>ま</rt></ruby>ざりやすくなる<ruby>現象<rt>げんしょう</rt></ruby>',
        ],
        a: 1,
        d: 'Paragraf 2 menjelaskan <ruby>間隔<rt>かんかく</rt></ruby>を<ruby>空<rt>あ</rt></ruby>けて<ruby>復習<rt>ふくしゅう</rt></ruby>する<ruby>方<rt>ほう</rt></ruby>が<ruby>定着<rt>ていちゃく</rt></ruby><ruby>率<rt>りつ</rt></ruby>が<ruby>高<rt>たか</rt></ruby>い (efek spasi / SRS).',
      },
      {
        type: 'detail',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>は「<ruby>忘<rt>わす</rt></ruby>れること」をどのように<ruby>捉<rt>とら</rt></ruby>えていますか。',
        opts: [
          '<ruby>現在<rt>げんざい</rt></ruby>の<ruby>勉強<rt>べんきょう</rt></ruby><ruby>法<rt>ほう</rt></ruby>や<ruby>復習<rt>ふくしゅう</rt></ruby>ペースが<ruby>合<rt>あ</rt></ruby>っていない<ruby>証拠<rt>しょうこ</rt></ruby>なので<ruby>避<rt>さ</rt></ruby>けたい<ruby>現象<rt>げんしょう</rt></ruby>だ',
          '<ruby>語学<rt>ごがく</rt></ruby>の<ruby>才能<rt>さいのう</rt></ruby>や<ruby>記憶<rt>きおく</rt></ruby><ruby>力<rt>りょく</rt></ruby>が<ruby>足<rt>た</rt></ruby>りないことを<ruby>示<rt>しめ</rt></ruby>す<ruby>失敗<rt>しっぱい</rt></ruby>として<ruby>反省<rt>はんせい</rt></ruby>したい<ruby>現象<rt>げんしょう</rt></ruby>',
          '<ruby>次<rt>つぎ</rt></ruby>の<ruby>復習<rt>ふくしゅう</rt></ruby>で<ruby>記憶<rt>きおく</rt></ruby>を<ruby>強<rt>つよ</rt></ruby>めるための<ruby>準備<rt>じゅんび</rt></ruby><ruby>段階<rt>だんかい</rt></ruby>として<ruby>前向<rt>まえむ</rt></ruby>きに<ruby>捉<rt>とら</rt></ruby>えるべきだ',
          '<ruby>年齢<rt>ねんれい</rt></ruby>を<ruby>重<rt>かさ</rt></ruby>ねると<ruby>誰<rt>だれ</rt></ruby>にでも<ruby>起<rt>お</rt></ruby>きる<ruby>仕方<rt>しかた</rt></ruby>ない<ruby>脳<rt>のう</rt></ruby>の<ruby>老化<rt>ろうか</rt></ruby><ruby>現象<rt>げんしょう</rt></ruby>にすぎない',
        ],
        a: 2,
        d: 'Paragraf 3: <ruby>忘却<rt>ぼうきゃく</rt></ruby>は<ruby>失敗<rt>しっぱい</rt></ruby>ではなく、<ruby>次<rt>つぎ</rt></ruby>の<ruby>復習<rt>ふくしゅう</rt></ruby>を<ruby>効果<rt>こうか</rt></ruby><ruby>的<rt>てき</rt></ruby>にするための<ruby>準備<rt>じゅんび</rt></ruby><ruby>段階<rt>だんかい</rt></ruby>。',
      },
    ],
  },
  {
    id: 'r15',
    lv: 'Menengah',
    kind: 'Artikel Lingkungan',
    title: '都市の緑化がもたらす意外な効果',
    titleRuby: '<ruby>都市<rt>とし</rt></ruby>の<ruby>緑化<rt>りょっか</rt></ruby>がもたらす<ruby>意外<rt>いがい</rt></ruby>な<ruby>効果<rt>こうか</rt></ruby>',
    paras: [
      'ビルの<ruby>屋上<rt>おくじょう</rt></ruby>や<ruby>壁面<rt>へきめん</rt></ruby>に<ruby>植物<rt>しょくぶつ</rt></ruby>を<ruby>植<rt>う</rt></ruby>える「<ruby>都市<rt>とし</rt></ruby><ruby>緑化<rt>りょっか</rt></ruby>」は、<ruby>夏場<rt>なつば</rt></ruby>の<ruby>気温<rt>きおん</rt></ruby><ruby>上昇<rt>じょうしょう</rt></ruby>を<ruby>抑<rt>おさ</rt></ruby>えるヒートアイランド<ruby>対策<rt>たいさく</rt></ruby>として<ruby>注目<rt>ちゅうもく</rt></ruby>されてきた。しかし<ruby>最近<rt>さいきん</rt></ruby>の<ruby>調査<rt>ちょうさ</rt></ruby>では、<ruby>温度<rt>おんど</rt></ruby><ruby>調節<rt>ちょうせつ</rt></ruby>だけでなく、<ruby>地域<rt>ちいき</rt></ruby>の<ruby>治安<rt>ちあん</rt></ruby>や<ruby>住民<rt>じゅうみん</rt></ruby>の<ruby>健康<rt>けんこう</rt></ruby>にも<ruby>良<rt>よ</rt></ruby>い<ruby>影響<rt>えいきょう</rt></ruby>があることが<ruby>分<rt>わ</rt></ruby>かってきた。',
      '<ruby>緑<rt>みどり</rt></ruby>の<ruby>多<rt>おお</rt></ruby>い<ruby>通<rt>とお</rt></ruby>りでは、<ruby>人<rt>ひと</rt></ruby>が<ruby>外<rt>そと</rt></ruby>を<ruby>歩<rt>ある</rt></ruby>く<ruby>時間<rt>じかん</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>え、<ruby>近所<rt>きんじょ</rt></ruby><ruby>同士<rt>どうし</rt></ruby>で<ruby>挨拶<rt>あいさつ</rt></ruby>を<ruby>交<rt>か</rt></ruby>わす<ruby>機会<rt>きかい</rt></ruby>が<ruby>自然<rt>しぜん</rt></ruby>に<ruby>生<rt>う</rt></ruby>まれる。<ruby>人目<rt>ひとめ</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えることで<ruby>防犯<rt>ぼうはん</rt></ruby><ruby>効果<rt>こうか</rt></ruby>が<ruby>高<rt>たか</rt></ruby>まるほか、<ruby>緑<rt>みどり</rt></ruby>を<ruby>見<rt>み</rt></ruby>ることによるストレス<ruby>軽減<rt>けいげん</rt></ruby>も<ruby>確認<rt>かくにん</rt></ruby>されている。',
      '<ruby>一方<rt>いっぽう</rt></ruby>で、<ruby>植<rt>う</rt></ruby>えた<ruby>後<rt>あと</rt></ruby>の<ruby>水<rt>みず</rt></ruby>やりや<ruby>剪定<rt>せんてい</rt></ruby>などの<ruby>維持<rt>いじ</rt></ruby><ruby>管理<rt>かんり</rt></ruby><ruby>費用<rt>ひよう</rt></ruby>が<ruby>課題<rt>かだい</rt></ruby>となっている。<ruby>行政<rt>ぎょうせい</rt></ruby>だけに<ruby>任<rt>まか</rt></ruby>せるのではなく、<ruby>地域<rt>ちいき</rt></ruby><ruby>住民<rt>じゅうみん</rt></ruby>や<ruby>企業<rt>きぎょう</rt></ruby>が<ruby>協力<rt>きょうりょく</rt></ruby>して<ruby>育<rt>そだ</rt></ruby>てる<ruby>仕組<rt>しく</rt></ruby>みづくりが<ruby>求<rt>もと</rt></ruby>められている。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>本文<rt>ほんぶん</rt></ruby>で<ruby>挙<rt>あ</rt></ruby>げられている<ruby>都市<rt>とし</rt></ruby><ruby>緑化<rt>りょっか</rt></ruby>の<ruby>課題<rt>かだい</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>虫<rt>むし</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えるのを<ruby>嫌<rt>きら</rt></ruby>った<ruby>周辺<rt>しゅうへん</rt></ruby><ruby>住民<rt>じゅうみん</rt></ruby>が<ruby>外出<rt>がいしゅつ</rt></ruby>を<ruby>控<rt>ひか</rt></ruby>えて<ruby>外<rt>そと</rt></ruby>を<ruby>歩<rt>ある</rt></ruby>かなくなること',
          '<ruby>植物<rt>しょくぶつ</rt></ruby>を<ruby>植<rt>う</rt></ruby>えるために<ruby>必要<rt>ひつよう</rt></ruby>なビルの<ruby>屋上<rt>おくじょう</rt></ruby>の<ruby>強度<rt>きょうど</rt></ruby>が<ruby>不足<rt>ふそく</rt></ruby>している<ruby>点<rt>てん</rt></ruby>',
          '<ruby>植物<rt>しょくぶつ</rt></ruby>が<ruby>熱<rt>ねつ</rt></ruby>を<ruby>閉<rt>と</rt></ruby>じ<ruby>込<rt>こ</rt></ruby>めるため<ruby>真夏<rt>まなつ</rt></ruby>の<ruby>都市<rt>とし</rt></ruby><ruby>部<rt>ぶ</rt></ruby>の<ruby>気温<rt>きおん</rt></ruby>が<ruby>上<rt>あ</rt></ruby>がること',
          '<ruby>植物<rt>しょくぶつ</rt></ruby>を<ruby>植<rt>う</rt></ruby>えた<ruby>後<rt>あと</rt></ruby>の<ruby>水<rt>みず</rt></ruby>やりや<ruby>剪定<rt>せんてい</rt></ruby>にかかる<ruby>維持<rt>いじ</rt></ruby><ruby>管理<rt>かんり</rt></ruby>の<ruby>費用<rt>ひよう</rt></ruby>や<ruby>手間<rt>てま</rt></ruby>',
        ],
        a: 3,
        d: 'Paragraf 3: <ruby>植<rt>う</rt></ruby>えた<ruby>後<rt>あと</rt></ruby>の<ruby>水<rt>みず</rt></ruby>やりや<ruby>剪定<rt>せんてい</rt></ruby>などの<ruby>維持<rt>いじ</rt></ruby><ruby>管理<rt>かんり</rt></ruby><ruby>費用<rt>ひよう</rt></ruby>が<ruby>課題<rt>かだい</rt></ruby>となっている。',
      },
      {
        type: 'alasan',
        q: '<ruby>都市<rt>とし</rt></ruby><ruby>緑化<rt>りょっか</rt></ruby>が<ruby>治安<rt>ちあん</rt></ruby><ruby>向上<rt>こうじょう</rt></ruby>につながる<ruby>理由<rt>りゆう</rt></ruby>として<ruby>述<rt>の</rt></ruby>べられているのはどれですか。',
        opts: [
          '<ruby>外<rt>そと</rt></ruby>を<ruby>歩<rt>ある</rt></ruby>く<ruby>人<rt>ひと</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>え、<ruby>近所<rt>きんじょ</rt></ruby>の<ruby>交流<rt>こうりゅう</rt></ruby>や<ruby>人目<rt>ひとめ</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えるから',
          '<ruby>緑化<rt>りょっか</rt></ruby><ruby>事業<rt>じぎょう</rt></ruby>と<ruby>合<rt>あ</rt></ruby>わせて<ruby>街灯<rt>がいとう</rt></ruby>の<ruby>数<rt>かず</rt></ruby>が2<ruby>倍<rt>ばい</rt></ruby>に<ruby>増<rt>ふ</rt></ruby>えるから',
          '<ruby>公園<rt>こうえん</rt></ruby>や<ruby>並木道<rt>なみきみち</rt></ruby>で<ruby>警察<rt>けいさつ</rt></ruby>のパトロールが<ruby>増<rt>ふ</rt></ruby>えるから',
          '<ruby>地域<rt>ちいき</rt></ruby>の<ruby>防犯<rt>ぼうはん</rt></ruby>カメラが<ruby>街路<rt>がいろ</rt></ruby><ruby>樹<rt>じゅ</rt></ruby>に<ruby>無料<rt>むりょう</rt></ruby>で<ruby>多数<rt>たすう</rt></ruby><ruby>設置<rt>せっち</rt></ruby>されるから',
        ],
        a: 0,
        d: 'Paragraf 2: <ruby>人<rt>ひと</rt></ruby>が<ruby>外<rt>そと</rt></ruby>を<ruby>歩<rt>ある</rt></ruby>く<ruby>時間<rt>じかん</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>え、<ruby>人目<rt>ひとめ</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えることで<ruby>防犯<rt>ぼうはん</rt></ruby><ruby>効果<rt>こうか</rt></ruby>が<ruby>高<rt>たか</rt></ruby>まる。',
      },
    ],
  },
  {
    id: 'r16',
    lv: 'Menengah',
    kind: 'Teknologi & Masyarakat',
    title: 'キャッシュレス化と家計管理',
    titleRuby: 'キャッシュレス<ruby>化<rt>か</rt></ruby>と<ruby>家計<rt>かけい</rt></ruby><ruby>管理<rt>かんり</rt></ruby>',
    paras: [
      'クレジットカードやスマートフォン<ruby>決済<rt>けっさい</rt></ruby>の<ruby>普及<rt>ふきゅう</rt></ruby>により、<ruby>現金<rt>げんきん</rt></ruby>を<ruby>持<rt>も</rt></ruby>ち<ruby>歩<rt>ある</rt></ruby>かずに<ruby>生活<rt>せいかつ</rt></ruby>できる<ruby>環境<rt>かんきょう</rt></ruby>が<ruby>整<rt>ととの</rt></ruby>ってきた。<ruby>会計<rt>かいけい</rt></ruby>が<ruby>素早<rt>すばや</rt></ruby>く<ruby>済<rt>す</rt></ruby>み、ポイントも<ruby>貯<rt>た</rt></ruby>まるため<ruby>利便性<rt>りべんせい</rt></ruby>は<ruby>高<rt>たか</rt></ruby>い。',
      'しかし、<ruby>財布<rt>さいふ</rt></ruby>から<ruby>紙幣<rt>しへい</rt></ruby>が<ruby>減<rt>へ</rt></ruby>っていく<ruby>実感<rt>じっかん</rt></ruby>がないため、つい<ruby>使<rt>つか</rt></ruby>いすぎてしまうという<ruby>声<rt>こえ</rt></ruby>も<ruby>少<rt>すく</rt></ruby>なくない。これを<ruby>防<rt>ふせ</rt></ruby>ぐには、<ruby>決済<rt>けっさい</rt></ruby>アプリと<ruby>家計簿<rt>かけいぼ</rt></ruby>アプリを<ruby>連携<rt>れんけい</rt></ruby>させ、<ruby>支出<rt>ししゅつ</rt></ruby>を<ruby>自動<rt>じどう</rt></ruby>で<ruby>可視化<rt>かしか</rt></ruby>する<ruby>工夫<rt>くふう</rt></ruby>が<ruby>有効<rt>ゆうこう</rt></ruby>だ。また、<ruby>毎月<rt>まいつき</rt></ruby>の<ruby>利用<rt>りよう</rt></ruby><ruby>上限額<rt>じょうげんがく</rt></ruby>を<ruby>事前<rt>じぜん</rt></ruby>に<ruby>設定<rt>せってい</rt></ruby>しておけば、<ruby>使<rt>つか</rt></ruby>いすぎを<ruby>未然<rt>みぜん</rt></ruby>に<ruby>防<rt>ふせ</rt></ruby>ぐことができる。',
      '<ruby>新<rt>あたら</rt></ruby>しい<ruby>道具<rt>どうぐ</rt></ruby>は、<ruby>便利<rt>べんり</rt></ruby>さだけに<ruby>頼<rt>たよ</rt></ruby>らず、<ruby>自分<rt>じぶん</rt></ruby>なりの<ruby>管理<rt>かんり</rt></ruby>ルールを<ruby>設<rt>もう</rt></ruby>けてこそ<ruby>真価<rt>しんか</rt></ruby>を<ruby>発揮<rt>はっき</rt></ruby>する。',
    ],
    qs: [
      {
        type: 'detail',
        q: 'キャッシュレス<ruby>決済<rt>けっさい</rt></ruby>で<ruby>使<rt>つか</rt></ruby>いすぎを<ruby>防<rt>ふせ</rt></ruby>ぐ<ruby>方法<rt>ほうほう</rt></ruby>として<ruby>本文<rt>ほんぶん</rt></ruby>にないものはどれですか。',
        opts: [
          '<ruby>毎月<rt>まいつき</rt></ruby>の<ruby>利用<rt>りよう</rt></ruby><ruby>上限<rt>じょうげん</rt></ruby><ruby>額<rt>がく</rt></ruby>を<ruby>設定<rt>せってい</rt></ruby>しておく',
          'すべての<ruby>買<rt>か</rt></ruby>い<ruby>物<rt>もの</rt></ruby>を<ruby>現金払<rt>げんきんばら</rt></ruby>いに<ruby>戻<rt>もど</rt></ruby>す',
          '<ruby>自分<rt>じぶん</rt></ruby>なりの<ruby>管理<rt>かんり</rt></ruby>ルールを<ruby>設<rt>もう</rt></ruby>ける',
          '<ruby>家計<rt>かけい</rt></ruby><ruby>簿<rt>ぼ</rt></ruby>アプリで<ruby>支出<rt>ししゅつ</rt></ruby>を<ruby>見<rt>み</rt></ruby>える<ruby>化<rt>か</rt></ruby>する',
        ],
        a: 1,
        d: 'Penulis tidak menyarankan kembali ke tunai penuh, melainkan menghubungkan aplikasi keuangan, memasang batas bulanan, dan membuat aturan pengelolaan sendiri.',
      },
    ],
  },
  {
    id: 'r17',
    lv: 'Menengah',
    kind: 'Artikel Komunikasi',
    title: '「聞く力」と沈黙の価値',
    titleRuby: '「<ruby>聞<rt>き</rt></ruby>く<ruby>力<rt>ちから</rt></ruby>」と<ruby>沈黙<rt>ちんもく</rt></ruby>の<ruby>価値<rt>かち</rt></ruby>',
    paras: [
      '<ruby>相手<rt>あいて</rt></ruby>の<ruby>相談<rt>そうだん</rt></ruby>に<ruby>乗<rt>の</rt></ruby>るとき、<ruby>会話<rt>かいわ</rt></ruby>が<ruby>途切<rt>とぎ</rt></ruby>れると<ruby>気<rt>き</rt></ruby>まずく<ruby>感<rt>かん</rt></ruby>じ、すぐにアドバイスや<ruby>解決策<rt>かいけつさく</rt></ruby>を<ruby>言<rt>い</rt></ruby>ってしまいがちだ。だが、<ruby>相談者<rt>そうだんしゃ</rt></ruby>が<ruby>黙<rt>だま</rt></ruby>り<ruby>込<rt>こ</rt></ruby>んだ<ruby>瞬間<rt>しゅんかん</rt></ruby>は、<ruby>頭<rt>あたま</rt></ruby>の<ruby>中<rt>なか</rt></ruby>で<ruby>自分<rt>じぶん</rt></ruby>の<ruby>気持<rt>きも</rt></ruby>ちを<ruby>整理<rt>せいり</rt></ruby>している<ruby>大切<rt>たいせつ</rt></ruby>な<ruby>時間<rt>じかん</rt></ruby>である<ruby>場合<rt>ばあい</rt></ruby>が<ruby>多<rt>おお</rt></ruby>い。',
      'その<ruby>沈黙<rt>ちんもく</rt></ruby>を<ruby>遮<rt>さえぎ</rt></ruby>って<ruby>急<rt>いそ</rt></ruby>いで<ruby>話<rt>はなし</rt></ruby>を<ruby>進<rt>すす</rt></ruby>めると、<ruby>相手<rt>あいて</rt></ruby>は「<ruby>最後<rt>さいご</rt></ruby>まで<ruby>聞<rt>き</rt></ruby>いてもらえなかった」と<ruby>感<rt>かん</rt></ruby>じてしまう。<ruby>熟練<rt>じゅくれん</rt></ruby>したカウンセラーほど、<ruby>数秒<rt>すうびょう</rt></ruby>の<ruby>沈黙<rt>ちんもく</rt></ruby>を<ruby>恐<rt>おそ</rt></ruby>れず、<ruby>相手<rt>あいて</rt></ruby>が<ruby>次<rt>つぎ</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>を<ruby>見<rt>み</rt></ruby>つけるまで<ruby>静<rt>しず</rt></ruby>かに<ruby>待<rt>ま</rt></ruby>つことができる。<ruby>本当<rt>ほんとう</rt></ruby>の「<ruby>聞<rt>き</rt></ruby>く<ruby>力<rt>ちから</rt></ruby>」とは、<ruby>言葉<rt>ことば</rt></ruby>だけでなく<ruby>沈黙<rt>ちんもく</rt></ruby>も<ruby>受<rt>う</rt></ruby>け<ruby>止<rt>と</rt></ruby>める<ruby>姿勢<rt>しせい</rt></ruby>に<ruby>表<rt>あらわ</rt></ruby>れる。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>相談<rt>そうだん</rt></ruby>を<ruby>受<rt>う</rt></ruby>けているときに<ruby>沈黙<rt>ちんもく</rt></ruby>が<ruby>生<rt>う</rt></ruby>まれたら、どうするのが<ruby>良<rt>よ</rt></ruby>いと<ruby>筆者<rt>ひっしゃ</rt></ruby>は<ruby>述<rt>の</rt></ruby>べていますか。',
        opts: [
          '<ruby>場<rt>ば</rt></ruby>の<ruby>気<rt>き</rt></ruby>まずさをなくすためすぐ<ruby>別<rt>べつ</rt></ruby>の<ruby>明<rt>あか</rt></ruby>るい<ruby>話題<rt>わだい</rt></ruby>へ<ruby>切<rt>き</rt></ruby>り<ruby>替<rt>か</rt></ruby>える',
          '<ruby>相手<rt>あいて</rt></ruby>を<ruby>安心<rt>あんしん</rt></ruby>させるためにすぐ<ruby>具体<rt>ぐたい</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>解決<rt>かいけつ</rt></ruby><ruby>策<rt>さく</rt></ruby>や<ruby>助言<rt>じょげん</rt></ruby>を<ruby>提示<rt>ていじ</rt></ruby>する',
          '<ruby>相手<rt>あいて</rt></ruby>が<ruby>気持<rt>きも</rt></ruby>ちを<ruby>整理<rt>せいり</rt></ruby>して<ruby>次<rt>つぎ</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>を<ruby>見<rt>み</rt></ruby>つけるまで<ruby>静<rt>しず</rt></ruby>かに<ruby>待<rt>ま</rt></ruby>つ',
          '<ruby>会話<rt>かいわ</rt></ruby>が<ruby>途切<rt>とぎ</rt></ruby>れないよう<ruby>短<rt>みじか</rt></ruby>い<ruby>質問<rt>しつもん</rt></ruby>を<ruby>連続<rt>れんぞく</rt></ruby>で<ruby>投<rt>な</rt></ruby>げかけて<ruby>引<rt>ひ</rt></ruby>き<ruby>出<rt>だ</rt></ruby>す',
        ],
        a: 2,
        d: '<ruby>熟練<rt>じゅくれん</rt></ruby>したカウンセラーほど、<ruby>数<rt>すう</rt></ruby><ruby>秒<rt>びょう</rt></ruby>の<ruby>沈黙<rt>ちんもく</rt></ruby>を<ruby>恐<rt>おそ</rt></ruby>れず、<ruby>相手<rt>あいて</rt></ruby>が<ruby>次<rt>つぎ</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>を<ruby>見<rt>み</rt></ruby>つけるまで<ruby>静<rt>しず</rt></ruby>かに<ruby>待<rt>ま</rt></ruby>つ。',
      },
    ],
  },
  {
    id: 'r18',
    lv: 'Menengah',
    kind: 'Artikel Transportasi',
    title: '地方鉄道を守る観光列車の挑戦',
    titleRuby: '<ruby>地方<rt>ちほう</rt></ruby><ruby>鉄道<rt>てつどう</rt></ruby>を<ruby>守<rt>まも</rt></ruby>る<ruby>観光<rt>かんこう</rt></ruby><ruby>列車<rt>れっしゃ</rt></ruby>の<ruby>挑戦<rt>ちょうせん</rt></ruby>',
    paras: [
      '<ruby>人口<rt>じんこう</rt></ruby><ruby>減少<rt>げんしょう</rt></ruby>と<ruby>自動車<rt>じどうしゃ</rt></ruby>の<ruby>普及<rt>ふきゅう</rt></ruby>により、<ruby>赤字<rt>あかじ</rt></ruby><ruby>経営<rt>けいえい</rt></ruby>に<ruby>苦<rt>くる</rt></ruby>しむ<ruby>地方<rt>ちほう</rt></ruby><ruby>鉄道<rt>てつどう</rt></ruby>が<ruby>全国<rt>ぜんこく</rt></ruby>に<ruby>増<rt>ふ</rt></ruby>えている。<ruby>単<rt>たん</rt></ruby>なる<ruby>移動<rt>いどう</rt></ruby><ruby>手段<rt>しゅだん</rt></ruby>としてだけでは<ruby>利用者<rt>りようしゃ</rt></ruby>を<ruby>増<rt>ふ</rt></ruby>やすことが<ruby>難<rt>むずか</rt></ruby>しいため、<ruby>地元<rt>じもと</rt></ruby>の<ruby>食材<rt>しょくざい</rt></ruby>を<ruby>使<rt>つか</rt></ruby>った<ruby>料理<rt>りょうり</rt></ruby>を<ruby>車内<rt>しゃない</rt></ruby>で<ruby>楽<rt>たの</rt></ruby>しめる「<ruby>観光<rt>かんこう</rt></ruby><ruby>列車<rt>れっしゃ</rt></ruby>」を<ruby>導入<rt>どうにゅう</rt></ruby>する<ruby>路線<rt>ろせん</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えてきた。',
      'こうした<ruby>列車<rt>れっしゃ</rt></ruby>は、「<ruby>乗<rt>の</rt></ruby>ること<ruby>自体<rt>じたい</rt></ruby>」を<ruby>旅<rt>たび</rt></ruby>の<ruby>目的<rt>もくてき</rt></ruby>に<ruby>変<rt>か</rt></ruby>えることで、<ruby>全国<rt>ぜんこく</rt></ruby>から<ruby>観光客<rt>かんこうきゃく</rt></ruby>を<ruby>呼<rt>よ</rt></ruby>び<ruby>込<rt>こ</rt></ruby>むことに<ruby>成功<rt>せいこう</rt></ruby>している。さらに、<ruby>停車駅<rt>ていしゃえき</rt></ruby>で<ruby>地元<rt>じもと</rt></ruby>の<ruby>特産品<rt>とくさんひん</rt></ruby>を<ruby>販売<rt>はんばい</rt></ruby>することで、<ruby>鉄道会社<rt>てつどうがいしゃ</rt></ruby>だけでなく<ruby>沿線<rt>えんせん</rt></ruby><ruby>地域<rt>ちいき</rt></ruby><ruby>全体<rt>ぜんたい</rt></ruby>の<ruby>活性化<rt>かっせいか</rt></ruby>にもつながっている。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>観光<rt>かんこう</rt></ruby><ruby>列車<rt>れっしゃ</rt></ruby>の<ruby>導入<rt>どうにゅう</rt></ruby>がもたらしている<ruby>効果<rt>こうか</rt></ruby>として<ruby>正<rt>ただ</rt></ruby>しいのはどれですか。',
        opts: [
          '<ruby>地域<rt>ちいき</rt></ruby>の<ruby>主要<rt>しゅよう</rt></ruby><ruby>道路<rt>どうろ</rt></ruby>を<ruby>走<rt>はし</rt></ruby>る<ruby>自家用車<rt>じかようしゃ</rt></ruby>の<ruby>通行<rt>つうこう</rt></ruby><ruby>量<rt>りょう</rt></ruby>を<ruby>半分<rt>はんぶん</rt></ruby><ruby>以下<rt>いか</rt></ruby>に<ruby>減<rt>へ</rt></ruby>らすことに<ruby>成功<rt>せいこう</rt></ruby>した',
          '<ruby>最新<rt>さいしん</rt></ruby>の<ruby>高速<rt>こうそく</rt></ruby><ruby>車両<rt>しゃりょう</rt></ruby>を<ruby>導入<rt>どうにゅう</rt></ruby>したことで<ruby>主要<rt>しゅよう</rt></ruby><ruby>都市<rt>とし</rt></ruby><ruby>間<rt>かん</rt></ruby>の<ruby>移動<rt>いどう</rt></ruby><ruby>時間<rt>じかん</rt></ruby>を<ruby>大幅<rt>おおはば</rt></ruby>に<ruby>短縮<rt>たんしゅく</rt></ruby>できた',
          '<ruby>自治体<rt>じちたい</rt></ruby>の<ruby>補助<rt>ほじょ</rt></ruby>で<ruby>運賃<rt>うんちん</rt></ruby>を<ruby>完全<rt>かんぜん</rt></ruby>に<ruby>無料<rt>むりょう</rt></ruby><ruby>化<rt>か</rt></ruby>し、<ruby>平日<rt>へいじつ</rt></ruby>の<ruby>通勤<rt>つうきん</rt></ruby><ruby>客<rt>きゃく</rt></ruby>を<ruby>大幅<rt>おおはば</rt></ruby>に<ruby>増<rt>ふ</rt></ruby>やせるようになった',
          '<ruby>乗<rt>の</rt></ruby>ること<ruby>自体<rt>じたい</rt></ruby>を<ruby>魅力<rt>みりょく</rt></ruby>にし、<ruby>鉄道<rt>てつどう</rt></ruby>だけでなく<ruby>沿線<rt>えんせん</rt></ruby><ruby>地域<rt>ちいき</rt></ruby><ruby>全体<rt>ぜんたい</rt></ruby>の<ruby>活性<rt>かっせい</rt></ruby><ruby>化<rt>か</rt></ruby>につながっている',
        ],
        a: 3,
        d: 'Paragraf 2 menjelaskan kereta wisata menjadikan pengalaman naik kereta sebagai tujuan dan mengaktifkan ekonomi wilayah sepanjang jalur.',
      },
    ],
  },

  // ===== PANJANG (6 paket, 620-880 karakter Jepang asli) =====
  {
    id: 'r19',
    lv: 'Panjang',
    kind: 'Esai Panjang JLPT N2',
    title: 'AI時代の「問いを立てる力」',
    titleRuby: 'AI<ruby>時代<rt>じだい</rt></ruby>の「<ruby>問<rt>と</rt></ruby>いを<ruby>立<rt>た</rt></ruby>てる<ruby>力<rt>ちから</rt></ruby>」',
    paras: [
      '<ruby>生成<rt>せいせい</rt></ruby>AIをはじめとする<ruby>技術<rt>ぎじゅつ</rt></ruby>の<ruby>急速<rt>きゅうそく</rt></ruby>な<ruby>進歩<rt>しんぽ</rt></ruby>により、<ruby>膨大<rt>ぼうだい</rt></ruby>な<ruby>情報<rt>じょうほう</rt></ruby>から<ruby>瞬時<rt>しゅんじ</rt></ruby>に<ruby>要約<rt>ようやく</rt></ruby>や<ruby>翻訳<rt>ほんやく</rt></ruby>、<ruby>企画書<rt>きかくしょ</rt></ruby>の<ruby>下書<rt>したが</rt></ruby>きを<ruby>作<rt>つく</rt></ruby>ることが<ruby>可能<rt>かのう</rt></ruby>になった。かつては「<ruby>正確<rt>せいかく</rt></ruby>に<ruby>素早<rt>すばや</rt></ruby>く<ruby>答<rt>こた</rt></ruby>えを<ruby>出<rt>だ</rt></ruby>す<ruby>能力<rt>のうりょく</rt></ruby>」が<ruby>学校<rt>がっこう</rt></ruby>でも<ruby>職場<rt>しょくば</rt></ruby>でも<ruby>最<rt>もっと</rt></ruby>も<ruby>高<rt>たか</rt></ruby>く<ruby>評価<rt>ひょうか</rt></ruby>されていたが、その<ruby>前提<rt>ぜんてい</rt></ruby>は<ruby>大<rt>おお</rt></ruby>きく<ruby>揺<rt>ゆ</rt></ruby>らぎつつある。<ruby>既<rt>すで</rt></ruby>に<ruby>正解<rt>せいかい</rt></ruby>が<ruby>存在<rt>そんざい</rt></ruby>する<ruby>問題<rt>もんだい</rt></ruby>を<ruby>効率<rt>こうりつ</rt></ruby>よく<ruby>解<rt>と</rt></ruby>く<ruby>作業<rt>さぎょう</rt></ruby>では、<ruby>人間<rt>にんげん</rt></ruby>が<ruby>機械<rt>きかい</rt></ruby>に<ruby>速度<rt>そくど</rt></ruby>で<ruby>勝<rt>か</rt></ruby>つことは<ruby>難<rt>むずか</rt></ruby>しい。',
      'もちろん、<ruby>基礎的<rt>きそてき</rt></ruby>な<ruby>知識<rt>ちしき</rt></ruby>や<ruby>語学力<rt>ごがくりょく</rt></ruby>が<ruby>不要<rt>ふよう</rt></ruby>になったわけではない。AIが<ruby>提示<rt>ていじ</rt></ruby>した<ruby>回答<rt>かいとう</rt></ruby>に<ruby>誤<rt>あやま</rt></ruby>りや<ruby>偏<rt>かたよ</rt></ruby>りがないかを<ruby>見抜<rt>みぬ</rt></ruby>くためには、<ruby>使<rt>つか</rt></ruby>う<ruby>側<rt>がわ</rt></ruby>に<ruby>確<rt>たし</rt></ruby>かな<ruby>判断<rt>はんだん</rt></ruby><ruby>基準<rt>きじゅん</rt></ruby>が<ruby>求<rt>もと</rt></ruby>められる。<ruby>知識<rt>ちしき</rt></ruby>がないままAIに<ruby>頼<rt>たよ</rt></ruby>り<ruby>切<rt>き</rt></ruby>れば、もっともらしい<ruby>嘘<rt>うそ</rt></ruby>をそのまま<ruby>信<rt>しん</rt></ruby>じてしまい、<ruby>重大<rt>じゅうだい</rt></ruby>な<ruby>判断<rt>はんだん</rt></ruby>ミスを<ruby>招<rt>まね</rt></ruby>く<ruby>危険<rt>きけん</rt></ruby>があるからだ。<ruby>道具<rt>どうぐ</rt></ruby>が<ruby>高度<rt>こうど</rt></ruby>になるほど、<ruby>使<rt>つか</rt></ruby>い<ruby>手<rt>て</rt></ruby>の<ruby>基礎体力<rt>きそたいりょく</rt></ruby>の<ruby>差<rt>さ</rt></ruby>が<ruby>結果<rt>けっか</rt></ruby>の<ruby>質<rt>しつ</rt></ruby>を<ruby>左右<rt>さゆう</rt></ruby>するようになる。',
      'さらに<ruby>今後<rt>こんご</rt></ruby>、<ruby>人間<rt>にんげん</rt></ruby>にとって<ruby>最<rt>もっと</rt></ruby>も<ruby>重要<rt>じゅうよう</rt></ruby>になるのは、「<ruby>何<rt>なに</rt></ruby>が<ruby>本当<rt>ほんとう</rt></ruby>の<ruby>課題<rt>かだい</rt></ruby>なのか」を<ruby>見極<rt>みきわ</rt></ruby>め、<ruby>適切<rt>てきせつ</rt></ruby>な「<ruby>問<rt>と</rt></ruby>い」を<ruby>立<rt>た</rt></ruby>てる<ruby>力<rt>ちから</rt></ruby>である。どれほど<ruby>優秀<rt>ゆうしゅう</rt></ruby>なツールであっても、<ruby>曖昧<rt>あいまい</rt></ruby>な<ruby>指示<rt>しじ</rt></ruby>からは<ruby>平凡<rt>へいぼん</rt></ruby>な<ruby>結果<rt>けっか</rt></ruby>しか<ruby>返<rt>かえ</rt></ruby>ってこない。<ruby>現場<rt>げんば</rt></ruby>の<ruby>違和感<rt>いわかん</rt></ruby>に<ruby>気<rt>き</rt></ruby>づき、<ruby>相手<rt>あいて</rt></ruby>の<ruby>言葉<rt>ことば</rt></ruby>の<ruby>裏<rt>うら</rt></ruby>にある<ruby>困<rt>こま</rt></ruby>りごとや<ruby>感情<rt>かんじょう</rt></ruby>を<ruby>汲<rt>く</rt></ruby>み<ruby>取<rt>と</rt></ruby>って<ruby>問題<rt>もんだい</rt></ruby>を<ruby>定義<rt>ていぎ</rt></ruby>する<ruby>働<rt>はたら</rt></ruby>きは、<ruby>実体験<rt>じったいけん</rt></ruby>を<ruby>持<rt>も</rt></ruby>つ<ruby>人間<rt>にんげん</rt></ruby>ならではの<ruby>役割<rt>やくわり</rt></ruby>だ。',
      '<ruby>実際<rt>じっさい</rt></ruby>、<ruby>先端<rt>せんたん</rt></ruby><ruby>企業<rt>きぎょう</rt></ruby>の<ruby>研修<rt>けんしゅう</rt></ruby>でも、<ruby>知識<rt>ちしき</rt></ruby>の<ruby>暗記<rt>あんき</rt></ruby>より「<ruby>顧客<rt>こきゃく</rt></ruby>への<ruby>観察<rt>かんさつ</rt></ruby>から<ruby>仮説<rt>かせつ</rt></ruby>を<ruby>立<rt>た</rt></ruby>てる<ruby>訓練<rt>くんれん</rt></ruby>」に<ruby>時間<rt>じかん</rt></ruby>を<ruby>割<rt>さ</rt></ruby>く<ruby>動<rt>うご</rt></ruby>きが<ruby>広<rt>ひろ</rt></ruby>がっている。<ruby>同<rt>おな</rt></ruby>じAIを<ruby>使<rt>つか</rt></ruby>っていても、「<ruby>売上<rt>うりあげ</rt></ruby>を<ruby>上<rt>あ</rt></ruby>げる<ruby>方法<rt>ほうほう</rt></ruby>を<ruby>教<rt>おし</rt></ruby>えて」と<ruby>漠然<rt>ばくぜん</rt></ruby>と<ruby>尋<rt>たず</rt></ruby>ねる<ruby>人<rt>ひと</rt></ruby>と、<ruby>現場<rt>げんば</rt></ruby>の<ruby>制約<rt>せいやく</rt></ruby>や<ruby>顧客<rt>こきゃく</rt></ruby><ruby>層<rt>そう</rt></ruby>を<ruby>踏<rt>ふ</rt></ruby>まえて<ruby>具体的<rt>ぐたいてき</rt></ruby>な<ruby>条件<rt>じょうけん</rt></ruby>を<ruby>整理<rt>せいり</rt></ruby>した<ruby>上<rt>うえ</rt></ruby>で<ruby>質問<rt>しつもん</rt></ruby>できる<ruby>人<rt>ひと</rt></ruby>とでは、<ruby>得<rt>え</rt></ruby>られる<ruby>提案<rt>ていあん</rt></ruby>の<ruby>深<rt>ふか</rt></ruby>さに<ruby>決定<rt>けってい</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>開<rt>ひら</rt></ruby>きが<ruby>生<rt>しょう</rt></ruby>じる。',
      '<ruby>技術<rt>ぎじゅつ</rt></ruby>に<ruby>仕事<rt>しごと</rt></ruby>を<ruby>奪<rt>うば</rt></ruby>われると<ruby>過度<rt>かど</rt></ruby>に<ruby>恐<rt>おそ</rt></ruby>れるのではなく、<ruby>機械<rt>きかい</rt></ruby>が<ruby>得意<rt>とくい</rt></ruby>な<ruby>処理<rt>しょり</rt></ruby>は<ruby>積極的<rt>せっきょくてき</rt></ruby>に<ruby>任<rt>まか</rt></ruby>せつつ、<ruby>人間<rt>にんげん</rt></ruby>は<ruby>基礎<rt>きそ</rt></ruby><ruby>教養<rt>きょうよう</rt></ruby>と<ruby>課題<rt>かだい</rt></ruby><ruby>発見<rt>はっけん</rt></ruby><ruby>能力<rt>のうりょく</rt></ruby>、そして<ruby>最終<rt>さいしゅう</rt></ruby><ruby>判断<rt>はんだん</rt></ruby>に<ruby>責任<rt>せきにん</rt></ruby>を<ruby>持<rt>も</rt></ruby>つ<ruby>姿勢<rt>しせい</rt></ruby>を<ruby>磨<rt>みが</rt></ruby>いていくことこそが、<ruby>変化<rt>へんか</rt></ruby>の<ruby>激<rt>はげ</rt></ruby>しい<ruby>時代<rt>じだい</rt></ruby>を<ruby>生<rt>い</rt></ruby>き<ruby>抜<rt>ぬ</rt></ruby>く<ruby>現実的<rt>げんじつてき</rt></ruby>な<ruby>道<rt>みち</rt></ruby>なのである。',
    ],
    qs: [
      {
        type: 'alasan',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>が「<ruby>基礎<rt>きそ</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>知識<rt>ちしき</rt></ruby>が<ruby>依然<rt>いぜん</rt></ruby>として<ruby>必要<rt>ひつよう</rt></ruby>だ」と<ruby>述<rt>の</rt></ruby>べる<ruby>理由<rt>りゆう</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          'AIが<ruby>出<rt>だ</rt></ruby>した<ruby>答<rt>こた</rt></ruby>えの<ruby>誤<rt>あやま</rt></ruby>りや<ruby>偏<rt>かたよ</rt></ruby>りを<ruby>見抜<rt>みぬ</rt></ruby>く<ruby>判断<rt>はんだん</rt></ruby><ruby>基準<rt>きじゅん</rt></ruby>が<ruby>必要<rt>ひつよう</rt></ruby>だから',
          '<ruby>学校<rt>がっこう</rt></ruby>や<ruby>資格<rt>しかく</rt></ruby>のテストで<ruby>高<rt>たか</rt></ruby>い<ruby>点数<rt>てんすう</rt></ruby>を<ruby>取<rt>と</rt></ruby>るために<ruby>重要<rt>じゅうよう</rt></ruby>だから',
          'AIのプログラムを<ruby>社員<rt>しゃいん</rt></ruby>が<ruby>自分<rt>じぶん</rt></ruby>で<ruby>書<rt>か</rt></ruby>くことが<ruby>求<rt>もと</rt></ruby>められるから',
          'AIに<ruby>頼<rt>たよ</rt></ruby>らず<ruby>重要<rt>じゅうよう</rt></ruby>な<ruby>業務<rt>ぎょうむ</rt></ruby><ruby>資料<rt>しりょう</rt></ruby>をすべて<ruby>手作業<rt>てさぎょう</rt></ruby>で<ruby>作成<rt>さくせい</rt></ruby>するため',
        ],
        a: 0,
        d: 'Paragraf 2: AIが<ruby>提示<rt>ていじ</rt></ruby>した<ruby>回答<rt>かいとう</rt></ruby>に<ruby>誤<rt>あやま</rt></ruby>りや<ruby>偏<rt>かたよ</rt></ruby>りがないかを<ruby>見抜<rt>みぬ</rt></ruby>くためには、<ruby>使<rt>つか</rt></ruby>う<ruby>側<rt>がわ</rt></ruby>に<ruby>確<rt>たし</rt></ruby>かな<ruby>判断<rt>はんだん</rt></ruby><ruby>基準<rt>きじゅん</rt></ruby>が<ruby>求<rt>もと</rt></ruby>められる。',
      },
      {
        type: 'detail',
        q: '<ruby>本文<rt>ほんぶん</rt></ruby>で<ruby>言<rt>い</rt></ruby>う「<ruby>問<rt>と</rt></ruby>いを<ruby>立<rt>た</rt></ruby>てる<ruby>力<rt>ちから</rt></ruby>」とは<ruby>具体<rt>ぐたい</rt></ruby><ruby>的<rt>てき</rt></ruby>にどのような<ruby>力<rt>ちから</rt></ruby>ですか。',
        opts: [
          '<ruby>既<rt>すで</rt></ruby>に<ruby>正解<rt>せいかい</rt></ruby>がある<ruby>複雑<rt>ふくざつ</rt></ruby>な<ruby>計算<rt>けいさん</rt></ruby>や<ruby>要約<rt>ようやく</rt></ruby>を<ruby>誰<rt>だれ</rt></ruby>よりも<ruby>速<rt>はや</rt></ruby>く<ruby>正確<rt>せいかく</rt></ruby>に<ruby>終<rt>お</rt></ruby>わらせる<ruby>力<rt>ちから</rt></ruby>',
          '<ruby>現場<rt>げんば</rt></ruby>の<ruby>違和感<rt>いわかん</rt></ruby>や<ruby>相手<rt>あいて</rt></ruby>の<ruby>困<rt>こま</rt></ruby>りごとから<ruby>本当<rt>ほんとう</rt></ruby>の<ruby>課題<rt>かだい</rt></ruby>を<ruby>見極<rt>みきわ</rt></ruby>めて<ruby>定義<rt>ていぎ</rt></ruby>する<ruby>力<rt>ちから</rt></ruby>',
          '<ruby>最新<rt>さいしん</rt></ruby>の<ruby>生成<rt>せいせい</rt></ruby>AIに<ruby>長文<rt>ちょうぶん</rt></ruby>の<ruby>専門<rt>せんもん</rt></ruby><ruby>資料<rt>しりょう</rt></ruby>を<ruby>一度<rt>いちど</rt></ruby>に<ruby>正確<rt>せいかく</rt></ruby>に<ruby>翻訳<rt>ほんやく</rt></ruby>させる<ruby>操作<rt>そうさ</rt></ruby><ruby>力<rt>りょく</rt></ruby>',
          '<ruby>過去<rt>かこ</rt></ruby>の<ruby>成功<rt>せいこう</rt></ruby><ruby>事例<rt>じれい</rt></ruby>や<ruby>膨大<rt>ぼうだい</rt></ruby>な<ruby>統計<rt>とうけい</rt></ruby>データを<ruby>細部<rt>さいぶ</rt></ruby>まで<ruby>正確<rt>せいかく</rt></ruby>に<ruby>暗記<rt>あんき</rt></ruby>しておく<ruby>力<rt>ちから</rt></ruby>',
        ],
        a: 1,
        d: 'Paragraf 3 menjelaskan kemampuan menangkap kejanggalan di lapangan dan kesulitan orang lain untuk merumuskan masalah yang sebenarnya.',
      },
      {
        type: 'mainidea',
        q: 'この<ruby>文章<rt>ぶんしょう</rt></ruby><ruby>全体<rt>ぜんたい</rt></ruby>を<ruby>通<rt>とお</rt></ruby>して<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>最<rt>もっと</rt></ruby>も<ruby>伝<rt>つた</rt></ruby>えたいことは<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>生成<rt>せいせい</rt></ruby>AIは<ruby>誤<rt>あやま</rt></ruby>りを<ruby>出<rt>だ</rt></ruby>す<ruby>危険<rt>きけん</rt></ruby>があるため、<ruby>職場<rt>しょくば</rt></ruby>への<ruby>導入<rt>どうにゅう</rt></ruby>は<ruby>全面<rt>ぜんめん</rt></ruby><ruby>的<rt>てき</rt></ruby>に<ruby>見送<rt>みおく</rt></ruby>りたい',
          'AIの<ruby>急速<rt>きゅうそく</rt></ruby>な<ruby>進歩<rt>しんぽ</rt></ruby>で<ruby>処理<rt>しょり</rt></ruby>が<ruby>自動<rt>じどう</rt></ruby><ruby>化<rt>か</rt></ruby>され、<ruby>人間<rt>にんげん</rt></ruby>の<ruby>基礎<rt>きそ</rt></ruby><ruby>学習<rt>がくしゅう</rt></ruby>や<ruby>教養<rt>きょうよう</rt></ruby>は<ruby>不要<rt>ふよう</rt></ruby>になった',
          'AIに<ruby>任<rt>まか</rt></ruby>せられる<ruby>処理<rt>しょり</rt></ruby>は<ruby>活用<rt>かつよう</rt></ruby>しつつ、<ruby>人間<rt>にんげん</rt></ruby>は<ruby>基礎<rt>きそ</rt></ruby><ruby>教養<rt>きょうよう</rt></ruby>と<ruby>課題<rt>かだい</rt></ruby><ruby>発見<rt>はっけん</rt></ruby><ruby>力<rt>りょく</rt></ruby>を<ruby>磨<rt>みが</rt></ruby>くべきだ',
          '<ruby>変化<rt>へんか</rt></ruby>の<ruby>激<rt>はげ</rt></ruby>しい<ruby>時代<rt>じだい</rt></ruby>は、<ruby>機械<rt>きかい</rt></ruby>に<ruby>代<rt>か</rt></ruby>われない<ruby>翻訳<rt>ほんやく</rt></ruby>や<ruby>要約<rt>ようやく</rt></ruby>の<ruby>仕事<rt>しごと</rt></ruby>に<ruby>大<rt>おお</rt></ruby>きな<ruby>価値<rt>かち</rt></ruby>がある',
        ],
        a: 2,
        d: 'Paragraf terakhir merangkum pesan utama: manfaatkan AI untuk pemrosesan rutin sambil mengasah pengetahuan dasar, penemuan masalah, dan tanggung jawab keputusan akhir.',
      },
    ],
  },
  {
    id: 'r20',
    lv: 'Panjang',
    kind: 'Esai Panjang JLPT N2',
    title: '図書館の新しい役割——「静かな場所」から「つながる場」へ',
    titleRuby: '<ruby>図書館<rt>としょかん</rt></ruby>の<ruby>新<rt>あたら</rt></ruby>しい<ruby>役割<rt>やくわり</rt></ruby>——「<ruby>静<rt>しず</rt></ruby>かな<ruby>場所<rt>ばしょ</rt></ruby>」から「つながる<ruby>場<rt>ば</rt></ruby>」へ',
    paras: [
      '<ruby>従来<rt>じゅうらい</rt></ruby>、<ruby>公共<rt>こうきょう</rt></ruby><ruby>図書館<rt>としょかん</rt></ruby>といえば「<ruby>私語<rt>しご</rt></ruby><ruby>厳禁<rt>げんきん</rt></ruby>で<ruby>静<rt>しず</rt></ruby>かに<ruby>本<rt>ほん</rt></ruby>を<ruby>読<rt>よ</rt></ruby>む<ruby>場所<rt>ばしょ</rt></ruby>」というイメージが<ruby>強<rt>つよ</rt></ruby>かった。しかし、インターネットや<ruby>電子書籍<rt>でんししょせき</rt></ruby>の<ruby>普及<rt>ふきゅう</rt></ruby>によって、<ruby>情報<rt>じょうほう</rt></ruby>を<ruby>得<rt>え</rt></ruby>るためだけに<ruby>図書館<rt>としょかん</rt></ruby>へ<ruby>足<rt>あし</rt></ruby>を<ruby>運<rt>はこ</rt></ruby>ぶ<ruby>人<rt>ひと</rt></ruby>は<ruby>減少<rt>げんしょう</rt></ruby><ruby>傾向<rt>けいこう</rt></ruby>にある。<ruby>特<rt>とく</rt></ruby>に<ruby>働<rt>はたら</rt></ruby>き<ruby>盛<rt>ざか</rt></ruby>りの<ruby>世代<rt>せだい</rt></ruby>や<ruby>若者<rt>わかもの</rt></ruby>にとって、<ruby>図書館<rt>としょかん</rt></ruby>は<ruby>日常<rt>にちじょう</rt></ruby>からやや<ruby>遠<rt>とお</rt></ruby>い<ruby>存在<rt>そんざい</rt></ruby>になりつつあった。',
      'そうした<ruby>中<rt>なか</rt></ruby>、<ruby>近年<rt>きんねん</rt></ruby><ruby>注目<rt>ちゅうもく</rt></ruby>されているのが「<ruby>滞在型<rt>たいざいがた</rt></ruby><ruby>図書館<rt>としょかん</rt></ruby>」という<ruby>新<rt>あたら</rt></ruby>しい<ruby>試<rt>こころ</rt></ruby>みだ。<ruby>館内<rt>かんない</rt></ruby>にカフェを<ruby>併設<rt>へいせつ</rt></ruby>したり、<ruby>親子<rt>おやこ</rt></ruby>が<ruby>声<rt>こえ</rt></ruby>を<ruby>出<rt>だ</rt></ruby>して<ruby>絵本<rt>えほん</rt></ruby>を<ruby>読<rt>よ</rt></ruby>めるエリアや、<ruby>市民<rt>しみん</rt></ruby>がグループで<ruby>議論<rt>ぎろん</rt></ruby>できるスペースを<ruby>設<rt>もう</rt></ruby>けたりする<ruby>自治体<rt>じちたい</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えている。<ruby>実際<rt>じっさい</rt></ruby>に、<ruby>改装<rt>かいそう</rt></ruby>によって<ruby>来館者数<rt>らいかんしゃすう</rt></ruby>が2<ruby>倍以上<rt>ばいいじょう</rt></ruby>に<ruby>伸<rt>の</rt></ruby>び、<ruby>周辺<rt>しゅうへん</rt></ruby>の<ruby>商店街<rt>しょうてんがい</rt></ruby>まで<ruby>賑<rt>にぎ</rt></ruby>わうようになった<ruby>事例<rt>じれい</rt></ruby>も<ruby>報告<rt>ほうこく</rt></ruby>されている。',
      'もっとも、こうした<ruby>変化<rt>へんか</rt></ruby>に<ruby>対<rt>たい</rt></ruby>して<ruby>賛成<rt>さんせい</rt></ruby>ばかりではない。「<ruby>騒<rt>さわ</rt></ruby>がしくなって<ruby>集中<rt>しゅうちゅう</rt></ruby>できない」「<ruby>娯楽<rt>ごらく</rt></ruby><ruby>施設<rt>しせつ</rt></ruby>のようになり、<ruby>専門書<rt>せんもんしょ</rt></ruby>や<ruby>地域<rt>ちいき</rt></ruby><ruby>資料<rt>しりょう</rt></ruby>といった<ruby>蔵書<rt>ぞうしょ</rt></ruby>の<ruby>質<rt>しつ</rt></ruby>が<ruby>軽視<rt>けいし</rt></ruby>されているのではないか」といった<ruby>批判的<rt>ひはんてき</rt></ruby>な<ruby>意見<rt>いけん</rt></ruby>も<ruby>根強<rt>ねづよ</rt></ruby>い。さらに、<ruby>民間<rt>みんかん</rt></ruby><ruby>企業<rt>きぎょう</rt></ruby>への<ruby>運営<rt>うんえい</rt></ruby><ruby>委託<rt>いたく</rt></ruby>に<ruby>伴<rt>ともな</rt></ruby>い、<ruby>話題<rt>わだい</rt></ruby><ruby>作<rt>さく</rt></ruby>ばかりが<ruby>並<rt>なら</rt></ruby>んで<ruby>長期的<rt>ちょうきてき</rt></ruby>な<ruby>資料<rt>しりょう</rt></ruby><ruby>保存<rt>ほぞん</rt></ruby>が<ruby>後回<rt>あとまわ</rt></ruby>しになることへの<ruby>懸念<rt>けねん</rt></ruby>も<ruby>指摘<rt>してき</rt></ruby>されている。',
      'この<ruby>対立<rt>たいりつ</rt></ruby>を<ruby>乗<rt>の</rt></ruby>り<ruby>越<rt>こ</rt></ruby>える<ruby>鍵<rt>かぎ</rt></ruby>は、<ruby>空間<rt>くうかん</rt></ruby>の<ruby>ゾーニング<rt>ぞーにんぐ</rt></ruby>（<ruby>区分<rt>くわ</rt></ruby>け）と<ruby>専門<rt>せんもん</rt></ruby><ruby>司書<rt>ししょ</rt></ruby>の<ruby>役割<rt>やくわり</rt></ruby><ruby>強化<rt>きょうか</rt></ruby>にある。<ruby>防音<rt>ぼうおん</rt></ruby>に<ruby>配慮<rt>はいりょ</rt></ruby>して<ruby>静寂<rt>せいじゃく</rt></ruby>を<ruby>守<rt>まも</rt></ruby>る<ruby>閲覧室<rt>えつらんしつ</rt></ruby>と、にぎやかに<ruby>学<rt>まな</rt></ruby>べる<ruby>交流<rt>こうりゅう</rt></ruby>エリアを<ruby>明確<rt>めいかく</rt></ruby>に<ruby>分<rt>わ</rt></ruby>ければ、<ruby>異<rt>こと</rt></ruby>なる<ruby>目的<rt>もくてき</rt></ruby>の<ruby>利用者<rt>りようしゃ</rt></ruby>が<ruby>互<rt>たが</rt></ruby>いに<ruby>気兼<rt>きが</rt></ruby>ねせず<ruby>共存<rt>きょうぞん</rt></ruby>できる。',
      'その<ruby>上<rt>うえ</rt></ruby>で、<ruby>市民<rt>しみん</rt></ruby>の<ruby>疑問<rt>ぎもん</rt></ruby>や<ruby>関心<rt>かんしん</rt></ruby>に<ruby>応<rt>おう</rt></ruby>じて<ruby>信頼<rt>しんらい</rt></ruby>できる<ruby>資料<rt>しりょう</rt></ruby>を<ruby>紹介<rt>しょうかい</rt></ruby>し、<ruby>本<rt>ほん</rt></ruby>と<ruby>人<rt>ひと</rt></ruby>を<ruby>結<rt>むす</rt></ruby>びつける<ruby>司書<rt>ししょ</rt></ruby>の<ruby>提案力<rt>ていあんりょく</rt></ruby>を<ruby>高<rt>たか</rt></ruby>めれば、<ruby>図書館<rt>としょかん</rt></ruby>は<ruby>知的<rt>ちてき</rt></ruby><ruby>拠点<rt>きょてん</rt></ruby>としての<ruby>本質<rt>ほんしつ</rt></ruby>を<ruby>保<rt>たも</rt></ruby>ちながら、<ruby>地域<rt>ちいき</rt></ruby>の<ruby>誰<rt>だれ</rt></ruby>もが<ruby>安心<rt>あんしん</rt></ruby>して<ruby>集<rt>つど</rt></ruby>える<ruby>場<rt>ば</rt></ruby>へと<ruby>進化<rt>しんか</rt></ruby>できるはずだ。',
    ],
    qs: [
      {
        type: 'detail',
        q: '「<ruby>滞在<rt>たいざい</rt></ruby><ruby>型<rt>がた</rt></ruby><ruby>図書館<rt>としょかん</rt></ruby>」に<ruby>対<rt>たい</rt></ruby>する<ruby>批判<rt>ひはん</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>意見<rt>いけん</rt></ruby>として<ruby>本文<rt>ほんぶん</rt></ruby>で<ruby>挙<rt>あ</rt></ruby>げられているのはどれですか。',
        opts: [
          '<ruby>館内<rt>かんない</rt></ruby>に<ruby>併設<rt>へいせつ</rt></ruby>されたカフェの<ruby>飲食<rt>いんしょく</rt></ruby><ruby>料金<rt>りょうきん</rt></ruby>が<ruby>高<rt>たか</rt></ruby>すぎて、<ruby>一般<rt>いっぱん</rt></ruby><ruby>市民<rt>しみん</rt></ruby>や<ruby>学生<rt>がくせい</rt></ruby>が<ruby>気軽<rt>きがる</rt></ruby>に<ruby>利用<rt>りよう</rt></ruby>しにくい<ruby>不満<rt>ふまん</rt></ruby>',
          '<ruby>紙<rt>かみ</rt></ruby>の<ruby>蔵書<rt>ぞうしょ</rt></ruby>や<ruby>交流<rt>こうりゅう</rt></ruby>エリアを<ruby>優先<rt>ゆうせん</rt></ruby>するあまり、オンラインの<ruby>電子<rt>でんし</rt></ruby><ruby>書籍<rt>しょせき</rt></ruby>が<ruby>読<rt>よ</rt></ruby>めなくなるという<ruby>問題<rt>もんだい</rt></ruby>',
          '<ruby>民間<rt>みんかん</rt></ruby><ruby>企業<rt>きぎょう</rt></ruby>への<ruby>運営<rt>うんえい</rt></ruby><ruby>委託<rt>いたく</rt></ruby>や<ruby>改装<rt>かいそう</rt></ruby><ruby>工事<rt>こうじ</rt></ruby>によって、<ruby>従来<rt>じゅうらい</rt></ruby>の<ruby>常連<rt>じょうれん</rt></ruby><ruby>客<rt>きゃく</rt></ruby>が<ruby>離<rt>はな</rt></ruby>れて<ruby>来館<rt>らいかん</rt></ruby><ruby>者<rt>しゃ</rt></ruby><ruby>数<rt>すう</rt></ruby>が<ruby>激減<rt>げきげん</rt></ruby>するという<ruby>懸念<rt>けねん</rt></ruby>',
          '<ruby>騒<rt>さわ</rt></ruby>がしくて<ruby>集中<rt>しゅうちゅう</rt></ruby>しにくく、<ruby>蔵書<rt>ぞうしょ</rt></ruby>の<ruby>質<rt>しつ</rt></ruby>や<ruby>長期<rt>ちょうき</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>資料<rt>しりょう</rt></ruby><ruby>保存<rt>ほぞん</rt></ruby>が<ruby>軽視<rt>けいし</rt></ruby>されるのではないかという<ruby>懸念<rt>けねん</rt></ruby>',
        ],
        a: 3,
        d: 'Paragraf 3: <ruby>騒<rt>さわ</rt></ruby>がしくなって<ruby>集中<rt>しゅうちゅう</rt></ruby>できない、<ruby>蔵書<rt>ぞうしょ</rt></ruby>の<ruby>質<rt>しつ</rt></ruby>が<ruby>軽視<rt>けいし</rt></ruby>されているのではないか、<ruby>長期<rt>ちょうき</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>資料<rt>しりょう</rt></ruby><ruby>保存<rt>ほぞん</rt></ruby>が<ruby>後回<rt>あとまわ</rt></ruby>しになる<ruby>懸念<rt>けねん</rt></ruby>。',
      },
      {
        type: 'mainidea',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>提案<rt>ていあん</rt></ruby>している<ruby>解決<rt>かいけつ</rt></ruby><ruby>策<rt>さく</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>静<rt>しず</rt></ruby>かな<ruby>閲覧<rt>えつらん</rt></ruby><ruby>室<rt>しつ</rt></ruby>と<ruby>交流<rt>こうりゅう</rt></ruby>エリアを<ruby>明確<rt>めいかく</rt></ruby>に<ruby>分<rt>わ</rt></ruby>け、<ruby>司書<rt>ししょ</rt></ruby>の<ruby>提案<rt>ていあん</rt></ruby><ruby>力<rt>りょく</rt></ruby>を<ruby>高<rt>たか</rt></ruby>める',
          '<ruby>維持<rt>いじ</rt></ruby><ruby>費<rt>ひ</rt></ruby>を<ruby>抑<rt>おさ</rt></ruby>えるため<ruby>公共<rt>こうきょう</rt></ruby><ruby>図書館<rt>としょかん</rt></ruby>を<ruby>完全<rt>かんぜん</rt></ruby>にオンライン<ruby>化<rt>か</rt></ruby>して<ruby>建物<rt>たてもの</rt></ruby>を<ruby>閉<rt>と</rt></ruby>じる',
          '<ruby>館内<rt>かんない</rt></ruby>の<ruby>静寂<rt>せいじゃく</rt></ruby>を<ruby>守<rt>まも</rt></ruby>るため<ruby>子<rt>こ</rt></ruby>どもや<ruby>団体<rt>だんたい</rt></ruby>の<ruby>入館<rt>にゅうかん</rt></ruby>を<ruby>曜日<rt>ようび</rt></ruby><ruby>別<rt>べつ</rt></ruby>に<ruby>制限<rt>せいげん</rt></ruby>する',
          '<ruby>批判<rt>ひはん</rt></ruby>を<ruby>避<rt>さ</rt></ruby>けるためカフェや<ruby>交流<rt>こうりゅう</rt></ruby>スペースを<ruby>撤去<rt>てっきょ</rt></ruby>して<ruby>元<rt>もと</rt></ruby>に<ruby>戻<rt>もど</rt></ruby>す',
        ],
        a: 0,
        d: 'Paragraf 4 & 5: <ruby>空間<rt>くうかん</rt></ruby>のゾーニング（<ruby>区分<rt>くわ</rt></ruby>け）と<ruby>専門<rt>せんもん</rt></ruby><ruby>司書<rt>ししょ</rt></ruby>の<ruby>役割<rt>やくわり</rt></ruby><ruby>強化<rt>きょうか</rt></ruby>。',
      },
      {
        type: 'infer',
        q: '<ruby>本文<rt>ほんぶん</rt></ruby>の<ruby>内容<rt>ないよう</rt></ruby>から<ruby>考<rt>かんが</rt></ruby>えて、これからの<ruby>司書<rt>ししょ</rt></ruby>に<ruby>期待<rt>きたい</rt></ruby>されている<ruby>役割<rt>やくわり</rt></ruby>に<ruby>最<rt>もっと</rt></ruby>も<ruby>近<rt>ちか</rt></ruby>いのはどれですか。',
        opts: [
          '<ruby>閲覧<rt>えつらん</rt></ruby><ruby>室<rt>しつ</rt></ruby>の<ruby>静寂<rt>せいじゃく</rt></ruby>を<ruby>保<rt>たも</rt></ruby>つため<ruby>来館<rt>らいかん</rt></ruby><ruby>者<rt>しゃ</rt></ruby>の<ruby>私語<rt>しご</rt></ruby>を<ruby>取<rt>と</rt></ruby>り<ruby>締<rt>し</rt></ruby>まる<ruby>業務<rt>ぎょうむ</rt></ruby>に<ruby>専念<rt>せんねん</rt></ruby>すること',
          '<ruby>利用<rt>りよう</rt></ruby><ruby>者<rt>しゃ</rt></ruby>の<ruby>関心<rt>かんしん</rt></ruby>や<ruby>疑問<rt>ぎもん</rt></ruby>に<ruby>合<rt>あ</rt></ruby>わせて<ruby>信頼<rt>しんらい</rt></ruby>できる<ruby>資料<rt>しりょう</rt></ruby>を<ruby>提案<rt>ていあん</rt></ruby>し、<ruby>本<rt>ほん</rt></ruby>と<ruby>人<rt>ひと</rt></ruby>をつなぐこと',
          '<ruby>来館<rt>らいかん</rt></ruby><ruby>者<rt>しゃ</rt></ruby><ruby>数<rt>すう</rt></ruby>を<ruby>増<rt>ふ</rt></ruby>やすため<ruby>話題<rt>わだい</rt></ruby>の<ruby>小説<rt>しょうせつ</rt></ruby>を<ruby>仕入<rt>しい</rt></ruby>れて<ruby>古<rt>ふる</rt></ruby>い<ruby>専門<rt>せんもん</rt></ruby><ruby>書<rt>しょ</rt></ruby>を<ruby>処分<rt>しょぶん</rt></ruby>すること',
          '<ruby>滞在<rt>たいざい</rt></ruby><ruby>型<rt>がた</rt></ruby><ruby>図書館<rt>としょかん</rt></ruby>の<ruby>収益<rt>しゅうえき</rt></ruby>を<ruby>高<rt>たか</rt></ruby>めるため<ruby>館内<rt>かんない</rt></ruby>のカフェで<ruby>接客<rt>せっきゃく</rt></ruby>や<ruby>調理<rt>ちょうり</rt></ruby><ruby>業務<rt>ぎょうむ</rt></ruby>を<ruby>担当<rt>たんとう</rt></ruby>すること',
        ],
        a: 1,
        d: 'Paragraf 5: <ruby>市民<rt>しみん</rt></ruby>の<ruby>疑問<rt>ぎもん</rt></ruby>や<ruby>関心<rt>かんしん</rt></ruby>に<ruby>応<rt>おう</rt></ruby>じて<ruby>信頼<rt>しんらい</rt></ruby>できる<ruby>資料<rt>しりょう</rt></ruby>を<ruby>紹介<rt>しょうかい</rt></ruby>し、<ruby>本<rt>ほん</rt></ruby>と<ruby>人<rt>ひと</rt></ruby>を<ruby>結<rt>むす</rt></ruby>びつける<ruby>司書<rt>ししょ</rt></ruby>の<ruby>提案<rt>ていあん</rt></ruby><ruby>力<rt>りょく</rt></ruby>を<ruby>高<rt>たか</rt></ruby>める。',
      },
    ],
  },
  {
    id: 'r21',
    lv: 'Panjang',
    kind: 'Esai Sains & Kesehatan',
    title: '睡眠負債が判断力に与える影響',
    titleRuby: '<ruby>睡眠<rt>すいみん</rt></ruby><ruby>負債<rt>ふさい</rt></ruby>が<ruby>判断力<rt>はんだんりょく</rt></ruby>に<ruby>与<rt>あた</rt></ruby>える<ruby>影響<rt>えいきょう</rt></ruby>',
    paras: [
      '<ruby>毎日<rt>まいにち</rt></ruby>のわずかな<ruby>睡眠<rt>すいみん</rt></ruby><ruby>不足<rt>ぶそく</rt></ruby>が<ruby>借金<rt>しゃっきん</rt></ruby>のように<ruby>積<rt>つ</rt></ruby>み<ruby>重<rt>かさ</rt></ruby>なる<ruby>状態<rt>じょうたい</rt></ruby>は「<ruby>睡眠<rt>すいみん</rt></ruby><ruby>負債<rt>ふさい</rt></ruby>」と<ruby>呼<rt>よ</rt></ruby>ばれる。<ruby>厄介<rt>やっかい</rt></ruby>なのは、<ruby>一晩<rt>ひとばん</rt></ruby><ruby>徹夜<rt>てつや</rt></ruby>した<ruby>場合<rt>ばあい</rt></ruby>と<ruby>違<rt>ちが</rt></ruby>い、<ruby>本人<rt>ほんにん</rt></ruby>に<ruby>強<rt>つよ</rt></ruby>い<ruby>眠気<rt>ねむけ</rt></ruby>の<ruby>自覚<rt>じかく</rt></ruby>が<ruby>薄<rt>うす</rt></ruby>いまま、<ruby>集中力<rt>しゅうちゅうりょく</rt></ruby>や<ruby>判断力<rt>はんだんりょく</rt></ruby>、<ruby>記憶<rt>きおく</rt></ruby>の<ruby>定着<rt>ていちゃく</rt></ruby><ruby>効率<rt>こうりつ</rt></ruby>が<ruby>確実<rt>かくじつ</rt></ruby>に<ruby>低下<rt>ていか</rt></ruby>していく<ruby>点<rt>てん</rt></ruby>にある。',
      'ある<ruby>研究<rt>けんきゅう</rt></ruby><ruby>実験<rt>じっけん</rt></ruby>では、6<ruby>時間<rt>じかん</rt></ruby><ruby>睡眠<rt>すいみん</rt></ruby>を2<ruby>週間<rt>しゅうかん</rt></ruby><ruby>続<rt>つづ</rt></ruby>けたグループは、<ruby>二晩<rt>ふたばん</rt></ruby><ruby>連続<rt>れんぞく</rt></ruby>で<ruby>徹夜<rt>てつや</rt></ruby>した<ruby>人<rt>ひと</rt></ruby>とほぼ<ruby>同程度<rt>どうていど</rt></ruby>まで<ruby>反応<rt>はんのう</rt></ruby><ruby>速度<rt>そくど</rt></ruby>や<ruby>注意力<rt>ちゅういりょく</rt></ruby>が<ruby>落<rt>お</rt></ruby>ちていたにもかかわらず、<ruby>自分<rt>じぶん</rt></ruby>では「それほど<ruby>眠<rt>ねむ</rt></ruby>くない」「<ruby>普段<rt>ふだん</rt></ruby>どおり<ruby>動<rt>うご</rt></ruby>けている」と<ruby>回答<rt>かいとう</rt></ruby>したという。つまり、<ruby>慢性<rt>まんせい</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>睡眠<rt>すいみん</rt></ruby><ruby>不足<rt>ぶそく</rt></ruby>は、<ruby>自分<rt>じぶん</rt></ruby>の<ruby>状態<rt>じょうたい</rt></ruby>を<ruby>客観的<rt>きゃっかんてき</rt></ruby>に<ruby>評価<rt>ひょうか</rt></ruby>する<ruby>力<rt>ちから</rt></ruby>まで<ruby>鈍<rt>にぶ</rt></ruby>らせてしまうのである。',
      'さらに<ruby>見落<rt>みお</rt></ruby>とせないのが、<ruby>感情<rt>かんじょう</rt></ruby>のコントロールへの<ruby>影響<rt>えいきょう</rt></ruby>だ。<ruby>睡眠<rt>すいみん</rt></ruby>が<ruby>足<rt>た</rt></ruby>りないと、<ruby>脳<rt>のう</rt></ruby>の<ruby>理性<rt>りせい</rt></ruby>を<ruby>司<rt>つかさど</rt></ruby>る<ruby>部分<rt>ぶぶん</rt></ruby>の<ruby>働<rt>はたら</rt></ruby>きが<ruby>弱<rt>よわ</rt></ruby>まり、<ruby>些細<rt>ささい</rt></ruby>なことで<ruby>苛立<rt>いらだ</rt></ruby>ったり、<ruby>リスク<rt>りすく</rt></ruby>を<ruby>軽視<rt>けいし</rt></ruby>した<ruby>性急<rt>せいきゅう</rt></ruby>な<ruby>決断<rt>けつだん</rt></ruby>を<ruby>下<rt>くだ</rt></ruby>しやすくなったりする。<ruby>職場<rt>しょくば</rt></ruby>での<ruby>人間<rt>にんげん</rt></ruby><ruby>関係<rt>かんけい</rt></ruby>のトラブルや<ruby>不注意<rt>ふちゅうい</rt></ruby>による<ruby>事故<rt>じこ</rt></ruby>の<ruby>背景<rt>はいけい</rt></ruby>に、<ruby>自覚<rt>じかく</rt></ruby>のない<ruby>睡眠<rt>すいみん</rt></ruby><ruby>負債<rt>ふさい</rt></ruby>が<ruby>潜<rt>ひそ</rt></ruby>んでいることも<ruby>珍<rt>めずら</rt></ruby>しくない。',
      'よく「<ruby>平日<rt>へいじつ</rt></ruby>の<ruby>不足分<rt>ふそくぶん</rt></ruby>は<ruby>週末<rt>しゅうまつ</rt></ruby>の<ruby>寝<rt>ね</rt></ruby>だめで<ruby>取<rt>と</rt></ruby>り<ruby>戻<rt>もど</rt></ruby>せる」と<ruby>考<rt>かんが</rt></ruby>えられがちだが、<ruby>休<rt>やす</rt></ruby>みの<ruby>日<rt>ひ</rt></ruby>に<ruby>昼<rt>ひる</rt></ruby>まで<ruby>寝<rt>ね</rt></ruby>てしまうと<ruby>体内時計<rt>たいないどけい</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きく<ruby>乱<rt>みだ</rt></ruby>れ、<ruby>月曜日<rt>げつようび</rt></ruby>の<ruby>朝<rt>あさ</rt></ruby>にかえって<ruby>時差<rt>じさ</rt></ruby>ぼけのような<ruby>強<rt>つよ</rt></ruby>いだるさを<ruby>招<rt>まね</rt></ruby>く。<ruby>専門家<rt>せんもんか</rt></ruby>は、<ruby>休日<rt>きゅうじつ</rt></ruby>の<ruby>起床<rt>きしょう</rt></ruby><ruby>時刻<rt>じこく</rt></ruby>のずれを<ruby>平日<rt>へいじつ</rt></ruby>の2<ruby>時間以内<rt>じかんいない</rt></ruby>にとどめ、むしろ<ruby>平日<rt>へいじつ</rt></ruby>の<ruby>就寝<rt>しゅうしん</rt></ruby><ruby>時刻<rt>じこく</rt></ruby>を30<ruby>分<rt>ぷん</rt></ruby><ruby>早<rt>はや</rt></ruby>めることや、<ruby>昼過<rt>ひるす</rt></ruby>ぎの15<ruby>分<rt>ふん</rt></ruby><ruby>程度<rt>ていど</rt></ruby>の<ruby>短<rt>みじか</rt></ruby>い<ruby>仮眠<rt>かみん</rt></ruby>を<ruby>取<rt>と</rt></ruby>り<ruby>入<rt>い</rt></ruby>れる<ruby>工夫<rt>くふう</rt></ruby>を<ruby>勧<rt>すす</rt></ruby>めている。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>実験<rt>じっけん</rt></ruby>の<ruby>結果<rt>けっか</rt></ruby>から<ruby>明<rt>あき</rt></ruby>らかになった「<ruby>睡眠<rt>すいみん</rt></ruby><ruby>負債<rt>ふさい</rt></ruby>」の<ruby>怖<rt>こわ</rt></ruby>さは<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>週末<rt>しゅうまつ</rt></ruby>に<ruby>昼<rt>ひる</rt></ruby>まで<ruby>長<rt>なが</rt></ruby>く<ruby>寝<rt>ね</rt></ruby>だめをすると<ruby>平日<rt>へいじつ</rt></ruby>に<ruby>覚<rt>おぼ</rt></ruby>えた<ruby>記憶<rt>きおく</rt></ruby><ruby>力<rt>りょく</rt></ruby>が<ruby>完全<rt>かんぜん</rt></ruby>に<ruby>消<rt>き</rt></ruby>えてしまうこと',
          '<ruby>毎日<rt>まいにち</rt></ruby>6<ruby>時間<rt>じかん</rt></ruby><ruby>睡眠<rt>すいみん</rt></ruby>を2<ruby>週間<rt>しゅうかん</rt></ruby><ruby>続<rt>つづ</rt></ruby>けると<ruby>激<rt>はげ</rt></ruby>しい<ruby>頭痛<rt>ずつう</rt></ruby>が<ruby>起<rt>お</rt></ruby>きて<ruby>動<rt>うご</rt></ruby>けなくなること',
          '<ruby>反応<rt>はんのう</rt></ruby><ruby>速度<rt>そくど</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きく<ruby>落<rt>お</rt></ruby>ちているのに、<ruby>本人<rt>ほんにん</rt></ruby>は<ruby>眠気<rt>ねむけ</rt></ruby>をあまり<ruby>自覚<rt>じかく</rt></ruby>できないこと',
          '<ruby>仕事<rt>しごと</rt></ruby>や<ruby>勉強<rt>べんきょう</rt></ruby>で<ruby>一度<rt>いちど</rt></ruby>でも<ruby>徹夜<rt>てつや</rt></ruby>すると<ruby>脳<rt>のう</rt></ruby>の<ruby>機能<rt>きのう</rt></ruby>が<ruby>元<rt>もと</rt></ruby>に<ruby>戻<rt>もど</rt></ruby>りにくくなること',
        ],
        a: 2,
        d: 'Paragraf 2: <ruby>反応<rt>はんのう</rt></ruby><ruby>速度<rt>そくど</rt></ruby>が<ruby>落<rt>お</rt></ruby>ちていたにもかかわらず、<ruby>自分<rt>じぶん</rt></ruby>では「それほど<ruby>眠<rt>ねむ</rt></ruby>くない」と<ruby>回答<rt>かいとう</rt></ruby>した。',
      },
      {
        type: 'alasan',
        q: '<ruby>週末<rt>しゅうまつ</rt></ruby>の「<ruby>寝<rt>ね</rt></ruby>だめ」が<ruby>根本<rt>こんぽん</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>解決<rt>かいけつ</rt></ruby>になりにくい<ruby>理由<rt>りゆう</rt></ruby>として<ruby>本文<rt>ほんぶん</rt></ruby>に<ruby>書<rt>か</rt></ruby>かれているのはどれですか。',
        opts: [
          '<ruby>休日<rt>きゅうじつ</rt></ruby>に<ruby>長時間<rt>ちょうじかん</rt></ruby>まとめて<ruby>眠<rt>ねむ</rt></ruby>るほど<ruby>脳<rt>のう</rt></ruby>の<ruby>記憶<rt>きおく</rt></ruby><ruby>容量<rt>ようりょう</rt></ruby>が<ruby>圧迫<rt>あっぱく</rt></ruby>されて<ruby>減少<rt>げんしょう</rt></ruby>してしまうから',
          '<ruby>平日<rt>へいじつ</rt></ruby>に30<ruby>分<rt>ぷん</rt></ruby><ruby>早<rt>はや</rt></ruby>く<ruby>就寝<rt>しゅうしん</rt></ruby>する<ruby>習慣<rt>しゅうかん</rt></ruby>がつくと<ruby>昼過<rt>ひるす</rt></ruby>ぎの<ruby>短<rt>みじか</rt></ruby>い<ruby>仮眠<rt>かみん</rt></ruby>が<ruby>取<rt>と</rt></ruby>れなくなるから',
          '<ruby>週末<rt>しゅうまつ</rt></ruby>に<ruby>寝<rt>ね</rt></ruby>すぎてしまうと<ruby>感情<rt>かんじょう</rt></ruby>の<ruby>起伏<rt>きふく</rt></ruby>がなくなって<ruby>冷静<rt>れいせい</rt></ruby>な<ruby>判断<rt>はんだん</rt></ruby>ができなくなるから',
          '<ruby>休日<rt>きゅうじつ</rt></ruby>に<ruby>昼<rt>ひる</rt></ruby>まで<ruby>寝<rt>ね</rt></ruby>ると<ruby>体内時計<rt>たいないどけい</rt></ruby>が<ruby>乱<rt>みだ</rt></ruby>れ、<ruby>月曜<rt>げつよう</rt></ruby>の<ruby>朝<rt>あさ</rt></ruby>にかえって<ruby>強<rt>つよ</rt></ruby>いだるさを<ruby>招<rt>まね</rt></ruby>くから',
        ],
        a: 3,
        d: 'Paragraf 4: <ruby>休<rt>やす</rt></ruby>みの<ruby>日<rt>ひ</rt></ruby>に<ruby>昼<rt>ひる</rt></ruby>まで<ruby>寝<rt>ね</rt></ruby>てしまうと<ruby>体内時計<rt>たいないどけい</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きく<ruby>乱<rt>みだ</rt></ruby>れ、<ruby>月曜日<rt>げつようび</rt></ruby>の<ruby>朝<rt>あさ</rt></ruby>にかえって<ruby>時差<rt>じさ</rt></ruby>ぼけのような<ruby>強<rt>つよ</rt></ruby>いだるさを<ruby>招<rt>まね</rt></ruby>く。',
      },
      {
        type: 'mainidea',
        q: '<ruby>専門<rt>せんもん</rt></ruby><ruby>家<rt>か</rt></ruby>が<ruby>勧<rt>すす</rt></ruby>めている<ruby>改善<rt>かいぜん</rt></ruby><ruby>策<rt>さく</rt></ruby>はどれですか。',
        opts: [
          '<ruby>休日<rt>きゅうじつ</rt></ruby>の<ruby>起床<rt>きしょう</rt></ruby><ruby>時間<rt>じかん</rt></ruby>のずれを2<ruby>時間<rt>じかん</rt></ruby><ruby>以内<rt>いない</rt></ruby>に<ruby>抑<rt>おさ</rt></ruby>え、<ruby>平日<rt>へいじつ</rt></ruby>に<ruby>少<rt>すこ</rt></ruby>し<ruby>早<rt>はや</rt></ruby>く<ruby>寝<rt>ね</rt></ruby>たり<ruby>短<rt>みじか</rt></ruby>い<ruby>仮眠<rt>かみん</rt></ruby>を<ruby>活用<rt>かつよう</rt></ruby>したりする',
          '<ruby>平日<rt>へいじつ</rt></ruby>も<ruby>休日<rt>きゅうじつ</rt></ruby>も<ruby>毎日<rt>まいにち</rt></ruby>きっちり6<ruby>時間<rt>じかん</rt></ruby><ruby>睡眠<rt>すいみん</rt></ruby>に<ruby>統一<rt>とういつ</rt></ruby>して、<ruby>体内時計<rt>たいないどけい</rt></ruby>のリズムを<ruby>完全<rt>かんぜん</rt></ruby>に<ruby>固定<rt>こてい</rt></ruby>する',
          '<ruby>忙<rt>いそが</rt></ruby>しい<ruby>平日<rt>へいじつ</rt></ruby>は15<ruby>分<rt>ふん</rt></ruby>の<ruby>短<rt>みじか</rt></ruby>い<ruby>仮眠<rt>かみん</rt></ruby>で<ruby>乗<rt>の</rt></ruby>り<ruby>切<rt>き</rt></ruby>り、<ruby>不足<rt>ふそく</rt></ruby>した<ruby>睡眠<rt>すいみん</rt></ruby><ruby>時間<rt>じかん</rt></ruby>は<ruby>週末<rt>しゅうまつ</rt></ruby>にまとめて<ruby>取<rt>と</rt></ruby>り<ruby>戻<rt>もど</rt></ruby>す',
          '<ruby>休日<rt>きゅうじつ</rt></ruby>の<ruby>朝<rt>あさ</rt></ruby>は<ruby>昼過<rt>ひるす</rt></ruby>ぎまでたっぷり<ruby>眠<rt>ねむ</rt></ruby>り<ruby>続<rt>つづ</rt></ruby>け、<ruby>平日<rt>へいじつ</rt></ruby>に<ruby>積<rt>つ</rt></ruby>み<ruby>重<rt>かさ</rt></ruby>なった<ruby>睡眠<rt>すいみん</rt></ruby><ruby>負債<rt>ふさい</rt></ruby>を<ruby>一度<rt>いちど</rt></ruby>に<ruby>解消<rt>かいしょう</rt></ruby>する',
        ],
        a: 0,
        d: 'Paragraf 4: <ruby>休日<rt>きゅうじつ</rt></ruby>の<ruby>起床<rt>きしょう</rt></ruby><ruby>時刻<rt>じこく</rt></ruby>のずれを2<ruby>時間<rt>じかん</rt></ruby><ruby>以内<rt>いない</rt></ruby>にとどめ、<ruby>平日<rt>へいじつ</rt></ruby>の<ruby>就寝<rt>しゅうしん</rt></ruby><ruby>時刻<rt>じこく</rt></ruby>を30<ruby>分<rt>ぷん</rt></ruby><ruby>早<rt>はや</rt></ruby>めることや15<ruby>分<rt>ふん</rt></ruby><ruby>程度<rt>ていど</rt></ruby>の<ruby>短<rt>みじか</rt></ruby>い<ruby>仮眠<rt>かみん</rt></ruby>を<ruby>勧<rt>すす</rt></ruby>めている。',
      },
    ],
  },
  {
    id: 'r22',
    lv: 'Panjang',
    kind: 'Esai Bisnis & Desain',
    title: '「引き算のデザイン」が選ばれる理由',
    titleRuby: '「<ruby>引<rt>ひ</rt></ruby>き<ruby>算<rt>ざん</rt></ruby>のデザイン」が<ruby>選<rt>えら</rt></ruby>ばれる<ruby>理由<rt>りゆう</rt></ruby>',
    paras: [
      '<ruby>家電製品<rt>かでんせいひん</rt></ruby>やアプリを<ruby>開発<rt>かいはつ</rt></ruby>する<ruby>際<rt>さい</rt></ruby>、<ruby>企業<rt>きぎょう</rt></ruby>はつい<ruby>競合<rt>きょうごう</rt></ruby><ruby>他社<rt>たしゃ</rt></ruby>に<ruby>負<rt>ま</rt></ruby>けまいとして<ruby>新機能<rt>しんきのう</rt></ruby>を<ruby>次々<rt>つぎつぎ</rt></ruby>と<ruby>追加<rt>ついか</rt></ruby>してしまいがちだ。カタログに<ruby>並<rt>なら</rt></ruby>ぶ<ruby>項目<rt>こうもく</rt></ruby>が<ruby>多<rt>おお</rt></ruby>いほど「<ruby>多機能<rt>たきのう</rt></ruby>でお<ruby>得<rt>とく</rt></ruby>だ」と<ruby>購入前<rt>こうにゅうまえ</rt></ruby>は<ruby>思<rt>おも</rt></ruby>えるが、<ruby>実際<rt>じっさい</rt></ruby>に<ruby>使<rt>つか</rt></ruby>い<ruby>始<rt>はじ</rt></ruby>めると、<ruby>利用者<rt>りようしゃ</rt></ruby>の<ruby>大半<rt>たいはん</rt></ruby>は<ruby>全体<rt>ぜんたい</rt></ruby>の2<ruby>割<rt>わり</rt></ruby>ほどの<ruby>機能<rt>きのう</rt></ruby>しか<ruby>使<rt>つか</rt></ruby>っていないという<ruby>調査<rt>ちょうさ</rt></ruby>もある。',
      '<ruby>画面<rt>がめん</rt></ruby>のボタンや<ruby>設定<rt>せってい</rt></ruby><ruby>項目<rt>こうもく</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えすぎると、<ruby>目的<rt>もくてき</rt></ruby>の<ruby>操作<rt>そうさ</rt></ruby>を<ruby>探<rt>さが</rt></ruby>すのに<ruby>迷<rt>まよ</rt></ruby>い、<ruby>説明書<rt>せつめいしょ</rt></ruby>を<ruby>読<rt>よ</rt></ruby>むこと<ruby>自体<rt>じたい</rt></ruby>が<ruby>負担<rt>ふたん</rt></ruby>になって<ruby>結果的<rt>けっかてき</rt></ruby>に<ruby>製品<rt>せいひん</rt></ruby>への<ruby>満足度<rt>まんぞくど</rt></ruby>が<ruby>下<rt>さ</rt></ruby>がる。そこで<ruby>近年<rt>きんねん</rt></ruby><ruby>支持<rt>しじ</rt></ruby>を<ruby>集<rt>あつ</rt></ruby>めているのが、<ruby>本質的<rt>ほんしつてき</rt></ruby>でない<ruby>要素<rt>ようそ</rt></ruby>を<ruby>思<rt>おも</rt></ruby>い<ruby>切<rt>き</rt></ruby>って<ruby>削<rt>けず</rt></ruby>る「<ruby>引<rt>ひ</rt></ruby>き<ruby>算<rt>ざん</rt></ruby>のデザイン」である。',
      'もっとも、<ruby>機能<rt>きのう</rt></ruby>を<ruby>減<rt>へ</rt></ruby>らす<ruby>決断<rt>けつだん</rt></ruby>は<ruby>社内<rt>しゃない</rt></ruby>で<ruby>強<rt>つよ</rt></ruby>い<ruby>抵抗<rt>ていこう</rt></ruby>に<ruby>遭<rt>あ</rt></ruby>いやすい。「この<ruby>機能<rt>きのう</rt></ruby>を<ruby>外<rt>はず</rt></ruby>したら<ruby>一部<rt>いちぶ</rt></ruby>の<ruby>顧客<rt>こきゃく</rt></ruby>から<ruby>不満<rt>ふまん</rt></ruby>が<ruby>出<rt>で</rt></ruby>るのではないか」という<ruby>不安<rt>ふあん</rt></ruby>が<ruby>働<rt>はたら</rt></ruby>くため、<ruby>会議<rt>かいぎ</rt></ruby>を<ruby>重<rt>かさ</rt></ruby>ねるほど<ruby>要素<rt>ようそ</rt></ruby>が<ruby>足<rt>た</rt></ruby>されていくのが<ruby>常<rt>つね</rt></ruby>だ。<ruby>誰<rt>だれ</rt></ruby>にでも<ruby>満遍<rt>まんべん</rt></ruby>なく<ruby>対応<rt>たいおう</rt></ruby>しようとした<ruby>結果<rt>けっか</rt></ruby>、<ruby>誰<rt>だれ</rt></ruby>にとっても<ruby>使<rt>つか</rt></ruby>いにくい<ruby>製品<rt>せいひん</rt></ruby>が<ruby>生<rt>う</rt></ruby>まれてしまうのである。',
      'だからこそ、<ruby>単<rt>たん</rt></ruby>に<ruby>機能<rt>きのう</rt></ruby>を<ruby>減<rt>へ</rt></ruby>らせばよいというものではない。<ruby>利用者<rt>りようしゃ</rt></ruby>が<ruby>日常<rt>にちじょう</rt></ruby>のどんな<ruby>場面<rt>ばめん</rt></ruby>で<ruby>何<rt>なに</rt></ruby>に<ruby>困<rt>こま</rt></ruby>っているのかを<ruby>徹底的<rt>てっていてき</rt></ruby>に<ruby>観察<rt>かんさつ</rt></ruby>し、<ruby>残<rt>のこ</rt></ruby>すべき<ruby>核<rt>かく</rt></ruby>を<ruby>極限<rt>きょくげん</rt></ruby>まで<ruby>磨<rt>みが</rt></ruby>き<ruby>上<rt>あ</rt></ruby>げた<ruby>上<rt>うえ</rt></ruby>で<ruby>余分<rt>よぶん</rt></ruby>なものを<ruby>手放<rt>てばな</rt></ruby>す<ruby>勇気<rt>ゆうき</rt></ruby>が<ruby>問<rt>と</rt></ruby>われる。<ruby>本当<rt>ほんとう</rt></ruby>のシンプルさとは、<ruby>手抜<rt>てぬ</rt></ruby>きや<ruby>省略<rt>しょうりゃく</rt></ruby>ではなく、<ruby>使<rt>つか</rt></ruby>い<ruby>手<rt>て</rt></ruby>への<ruby>深<rt>ふか</rt></ruby>い<ruby>理解<rt>りかい</rt></ruby>の<ruby>到達点<rt>とうたつてん</rt></ruby>なのである。',
    ],
    qs: [
      {
        type: 'alasan',
        q: '<ruby>多<rt>た</rt></ruby><ruby>機能<rt>きのう</rt></ruby>な<ruby>製品<rt>せいひん</rt></ruby>が<ruby>必<rt>かなら</rt></ruby>ずしも<ruby>満足<rt>まんぞく</rt></ruby><ruby>度<rt>ど</rt></ruby>につながらない<ruby>理由<rt>りゆう</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>開発<rt>かいはつ</rt></ruby><ruby>費<rt>ひ</rt></ruby>が<ruby>膨<rt>ふく</rt></ruby>らむため<ruby>販売<rt>はんばい</rt></ruby><ruby>価格<rt>かかく</rt></ruby>が<ruby>競合<rt>きょうごう</rt></ruby><ruby>他社<rt>たしゃ</rt></ruby>の3<ruby>倍<rt>ばい</rt></ruby><ruby>以上<rt>いじょう</rt></ruby>になるから',
          '<ruby>操作<rt>そうさ</rt></ruby><ruby>項目<rt>こうもく</rt></ruby>が<ruby>多<rt>おお</rt></ruby>すぎて<ruby>迷<rt>まよ</rt></ruby>いやすく、ほとんどの<ruby>機能<rt>きのう</rt></ruby>は<ruby>使<rt>つか</rt></ruby>われないから',
          '<ruby>部品<rt>ぶひん</rt></ruby>の<ruby>数<rt>かず</rt></ruby>が<ruby>多<rt>おお</rt></ruby>すぎて<ruby>故障<rt>こしょう</rt></ruby>しやすくメーカーでも<ruby>修理<rt>しゅうり</rt></ruby>が<ruby>難<rt>むずか</rt></ruby>しいから',
          'ボタンが<ruby>増<rt>ふ</rt></ruby>えすぎると<ruby>製品<rt>せいひん</rt></ruby>デザインの<ruby>印象<rt>いんしょう</rt></ruby>が<ruby>古臭<rt>ふるくさ</rt></ruby>くなるから',
        ],
        a: 1,
        d: 'Paragraf 1 & 2: sebagian besar pengguna hanya memakai ~20% fitur, dan tombol berlebihan membuat pengguna bingung serta terbebani membaca manual.',
      },
      {
        type: 'detail',
        q: '<ruby>社内<rt>しゃない</rt></ruby>で「<ruby>引<rt>ひ</rt></ruby>き<ruby>算<rt>ざん</rt></ruby>のデザイン」を<ruby>実行<rt>じっこう</rt></ruby>するのが<ruby>難<rt>むずか</rt></ruby>しい<ruby>理由<rt>りゆう</rt></ruby>として<ruby>挙<rt>あ</rt></ruby>げられているのはどれですか。',
        opts: [
          '<ruby>業界<rt>ぎょうかい</rt></ruby>の<ruby>安全<rt>あんぜん</rt></ruby><ruby>基準<rt>きじゅん</rt></ruby>や<ruby>法律<rt>ほうりつ</rt></ruby>で<ruby>一定<rt>いってい</rt></ruby>の<ruby>機能<rt>きのう</rt></ruby><ruby>数<rt>すう</rt></ruby>を<ruby>搭載<rt>とうさい</rt></ruby>することが<ruby>定<rt>さだ</rt></ruby>められているから',
          '<ruby>要素<rt>ようそ</rt></ruby>を<ruby>削<rt>けず</rt></ruby>ったシンプルな<ruby>製品<rt>せいひん</rt></ruby>ほど<ruby>開発<rt>かいはつ</rt></ruby><ruby>期間<rt>きかん</rt></ruby>が<ruby>伸<rt>の</rt></ruby>び<ruby>製造<rt>せいぞう</rt></ruby>コストが<ruby>高<rt>たか</rt></ruby>くなるから',
          '<ruby>機能<rt>きのう</rt></ruby>を<ruby>外<rt>はず</rt></ruby>すと<ruby>一部<rt>いちぶ</rt></ruby>の<ruby>顧客<rt>こきゃく</rt></ruby>から<ruby>不満<rt>ふまん</rt></ruby>が<ruby>出<rt>で</rt></ruby>るのではないかという<ruby>不安<rt>ふあん</rt></ruby>が<ruby>働<rt>はたら</rt></ruby>くから',
          '<ruby>社内<rt>しゃない</rt></ruby>で<ruby>引<rt>ひ</rt></ruby>き<ruby>算<rt>ざん</rt></ruby>のデザインを<ruby>担当<rt>たんとう</rt></ruby>できる<ruby>優秀<rt>ゆうしゅう</rt></ruby>なデザイナーが<ruby>不足<rt>ふそく</rt></ruby>しているから',
        ],
        a: 2,
        d: 'Paragraf 3: この<ruby>機能<rt>きのう</rt></ruby>を<ruby>外<rt>はず</rt></ruby>したら<ruby>一部<rt>いちぶ</rt></ruby>の<ruby>顧客<rt>こきゃく</rt></ruby>から<ruby>不満<rt>ふまん</rt></ruby>が<ruby>出<rt>で</rt></ruby>るのではないかという<ruby>不安<rt>ふあん</rt></ruby>が<ruby>働<rt>はたら</rt></ruby>くため、<ruby>会議<rt>かいぎ</rt></ruby>を<ruby>重<rt>かさ</rt></ruby>ねるほど<ruby>要素<rt>ようそ</rt></ruby>が<ruby>足<rt>た</rt></ruby>されていく。',
      },
      {
        type: 'mainidea',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>考<rt>かんが</rt></ruby>える「<ruby>引<rt>ひ</rt></ruby>き<ruby>算<rt>ざん</rt></ruby>のデザイン」の<ruby>条件<rt>じょうけん</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>利用<rt>りよう</rt></ruby><ruby>者<rt>しゃ</rt></ruby>が<ruby>迷<rt>まよ</rt></ruby>わないよう<ruby>取扱<rt>とりあつかい</rt></ruby><ruby>説明<rt>せつめい</rt></ruby><ruby>書<rt>しょ</rt></ruby>を<ruby>厚<rt>あつ</rt></ruby>くして<ruby>各<rt>かく</rt></ruby><ruby>機能<rt>きのう</rt></ruby>を<ruby>詳細<rt>しょうさい</rt></ruby>に<ruby>解説<rt>かいせつ</rt></ruby>すること',
          '<ruby>独自<rt>どくじ</rt></ruby>の<ruby>工夫<rt>くふう</rt></ruby>を<ruby>避<rt>さ</rt></ruby>け<ruby>競合<rt>きょうごう</rt></ruby><ruby>他社<rt>たしゃ</rt></ruby>の<ruby>人気<rt>にんき</rt></ruby><ruby>製品<rt>せいひん</rt></ruby>と<ruby>同<rt>おな</rt></ruby>じ<ruby>機能<rt>きのう</rt></ruby>をそのまま<ruby>真似<rt>まね</rt></ruby>すること',
          '<ruby>製造<rt>せいぞう</rt></ruby>コストを<ruby>抑<rt>おさ</rt></ruby>えるため<ruby>利用<rt>りよう</rt></ruby><ruby>者<rt>しゃ</rt></ruby>の<ruby>声<rt>こえ</rt></ruby>を<ruby>聞<rt>き</rt></ruby>かず<ruby>機能<rt>きのう</rt></ruby>を<ruby>半分<rt>はんぶん</rt></ruby><ruby>以下<rt>いか</rt></ruby>に<ruby>減<rt>へ</rt></ruby>らすこと',
          '<ruby>利用<rt>りよう</rt></ruby><ruby>者<rt>しゃ</rt></ruby>の<ruby>求<rt>もと</rt></ruby>める<ruby>核<rt>かく</rt></ruby>を<ruby>深<rt>ふか</rt></ruby>く<ruby>観察<rt>かんさつ</rt></ruby>して<ruby>磨<rt>みが</rt></ruby>き<ruby>上<rt>あ</rt></ruby>げた<ruby>上<rt>うえ</rt></ruby>で、<ruby>余分<rt>よぶん</rt></ruby>な<ruby>要素<rt>ようそ</rt></ruby>を<ruby>手放<rt>てばな</rt></ruby>すこと',
        ],
        a: 3,
        d: 'Paragraf 4: <ruby>残<rt>のこ</rt></ruby>すべき<ruby>核<rt>かく</rt></ruby>を<ruby>磨<rt>みが</rt></ruby>き<ruby>上<rt>あ</rt></ruby>げた<ruby>上<rt>うえ</rt></ruby>で<ruby>余分<rt>よぶん</rt></ruby>なものを<ruby>手放<rt>てばな</rt></ruby>す<ruby>勇気<rt>ゆうき</rt></ruby>が<ruby>問<rt>と</rt></ruby>われる。',
      },
    ],
  },
  {
    id: 'r33',
    lv: 'Panjang',
    kind: 'Esai Panjang JLPT N2 (Lingkungan & Ekonomi)',
    title: '「修理する権利」と循環型社会への転換',
    titleRuby: '「<ruby>修理<rt>しゅうり</rt></ruby>する<ruby>権利<rt>けんり</rt></ruby>」と<ruby>循環型<rt>じゅんかんがた</rt></ruby><ruby>社会<rt>しゃかい</rt></ruby>への<ruby>転換<rt>てんかん</rt></ruby>',
    paras: [
      '<ruby>現代<rt>げんだい</rt></ruby>の<ruby>消費<rt>しょうひ</rt></ruby><ruby>社会<rt>しゃかい</rt></ruby>では、<ruby>家電<rt>かでん</rt></ruby>やスマートフォンが<ruby>故障<rt>こしょう</rt></ruby>した<ruby>際<rt>さい</rt></ruby>、「<ruby>修理<rt>しゅうり</rt></ruby>するより<ruby>新品<rt>しんぴん</rt></ruby>を<ruby>買<rt>か</rt></ruby>い<ruby>替<rt>か</rt></ruby>えた<ruby>方<rt>ほう</rt></ruby>が<ruby>安<rt>やす</rt></ruby>くて<ruby>早<rt>はや</rt></ruby>い」という<ruby>状況<rt>じょうきょう</rt></ruby>が<ruby>当<rt>あ</rt></ruby>たり<ruby>前<rt>まえ</rt></ruby>になっている。<ruby>部品<rt>ぶひん</rt></ruby>が<ruby>特殊<rt>とくしゅ</rt></ruby>な<ruby>接着剤<rt>せっちゃくざい</rt></ruby>で<ruby>固定<rt>こてい</rt></ruby>されていたり、<ruby>発売<rt>はつばい</rt></ruby>から<ruby>数年<rt>すうねん</rt></ruby>で<ruby>交換<rt>こうかん</rt></ruby><ruby>部品<rt>ぶひん</rt></ruby>の<ruby>供給<rt>きょうきゅう</rt></ruby>が<ruby>終了<rt>しゅうりょう</rt></ruby>したりするため、まだ<ruby>十分<rt>じゅうぶん</rt></ruby>に<ruby>使<rt>つか</rt></ruby>える<ruby>製品<rt>せいひん</rt></ruby>まで<ruby>大量<rt>たいりょう</rt></ruby>に<ruby>廃棄<rt>はいき</rt></ruby>されてきた。',
      'こうした「<ruby>大量<rt>たいりょう</rt></ruby><ruby>生産<rt>せいさん</rt></ruby>・<ruby>大量<rt>たいりょう</rt></ruby><ruby>廃棄<rt>はいき</rt></ruby>」の<ruby>流<rt>なが</rt></ruby>れを<ruby>見直<rt>みなお</rt></ruby>す<ruby>動<rt>うご</rt></ruby>きとして、<ruby>欧米<rt>おうべい</rt></ruby>を<ruby>中心<rt>ちゅうしん</rt></ruby>に「<ruby>修理<rt>しゅうり</rt></ruby>する<ruby>権利<rt>けんり</rt></ruby>」を<ruby>法制化<rt>ほうせいか</rt></ruby>する<ruby>取<rt>と</rt></ruby>り<ruby>組<rt>く</rt></ruby>みが<ruby>広<rt>ひろ</rt></ruby>がっている。メーカーに<ruby>一定<rt>いってい</rt></ruby><ruby>期間<rt>きかん</rt></ruby>の<ruby>部品<rt>ぶひん</rt></ruby><ruby>保管<rt>ほかん</rt></ruby>や<ruby>修理<rt>しゅうり</rt></ruby>マニュアルの<ruby>公開<rt>こうかい</rt></ruby>を<ruby>義務<rt>ぎむ</rt></ruby>づけ、<ruby>消費者<rt>しょうひしゃ</rt></ruby>や<ruby>地域<rt>ちいき</rt></ruby>の<ruby>修理店<rt>しゅうりてん</rt></ruby>でも<ruby>適正<rt>てきせい</rt></ruby><ruby>価格<rt>かかく</rt></ruby>で<ruby>直<rt>なお</rt></ruby>せるようにする<ruby>仕組<rt>しく</rt></ruby>みだ。',
      '<ruby>一方<rt>いっぽう</rt></ruby>で、<ruby>企業<rt>きぎょう</rt></ruby><ruby>側<rt>がわ</rt></ruby>からは<ruby>慎重<rt>しんちょう</rt></ruby>な<ruby>声<rt>こえ</rt></ruby>も<ruby>上<rt>あ</rt></ruby>がっている。<ruby>防水性<rt>ぼうすいせい</rt></ruby>や<ruby>薄型化<rt>うすがたか</rt></ruby>を<ruby>追求<rt>ついきゅう</rt></ruby>すると<ruby>分解<rt>ぶんかい</rt></ruby>しやすい<ruby>構造<rt>こうぞう</rt></ruby>との<ruby>両立<rt>りょうりつ</rt></ruby>が<ruby>難<rt>むずか</rt></ruby>しくなり、<ruby>安全<rt>あんぜん</rt></ruby><ruby>基準<rt>きじゅん</rt></ruby>を<ruby>満<rt>み</rt></ruby>たさない<ruby>非正規<rt>ひせいき</rt></ruby><ruby>修理<rt>しゅうり</rt></ruby>による<ruby>発火<rt>はっか</rt></ruby><ruby>事故<rt>じこ</rt></ruby>などのリスクも<ruby>無視<rt>むし</rt></ruby>できないというのだ。また、<ruby>新品<rt>しんぴん</rt></ruby>の<ruby>販売<rt>はんばい</rt></ruby><ruby>台数<rt>だいすう</rt></ruby>が<ruby>減<rt>へ</rt></ruby>れば、<ruby>開発<rt>かいはつ</rt></ruby><ruby>投資<rt>とうし</rt></ruby>の<ruby>回収<rt>かいしゅう</rt></ruby>が<ruby>難<rt>むずか</rt></ruby>しくなるとの<ruby>懸念<rt>けねん</rt></ruby>もある。',
      'しかし、<ruby>資源<rt>しげん</rt></ruby>の<ruby>制約<rt>せいやく</rt></ruby>や<ruby>環境<rt>かんきょう</rt></ruby><ruby>負荷<rt>ふか</rt></ruby>が<ruby>深刻化<rt>しんこくか</rt></ruby>する<ruby>中<rt>なか</rt></ruby>、<ruby>製品<rt>せいひん</rt></ruby>を<ruby>売<rt>う</rt></ruby>り<ruby>切<rt>き</rt></ruby>るだけのビジネスモデルには<ruby>限界<rt>げんかい</rt></ruby>が<ruby>見<rt>み</rt></ruby>えている。<ruby>長<rt>なが</rt></ruby>く<ruby>使<rt>つか</rt></ruby>える<ruby>設計<rt>せっけい</rt></ruby>を<ruby>強<rt>つよ</rt></ruby>みに<ruby>変<rt>か</rt></ruby>え、<ruby>保守<rt>ほしゅ</rt></ruby>サービスや<ruby>部品<rt>ぶひん</rt></ruby><ruby>交換<rt>こうかん</rt></ruby>、<ruby>再生品<rt>さいせいひん</rt></ruby>の<ruby>販売<rt>はんばい</rt></ruby>を<ruby>通<rt>つう</rt></ruby>じて<ruby>顧客<rt>こきゃく</rt></ruby>と<ruby>継続的<rt>けいぞくてき</rt></ruby>な<ruby>信頼<rt>しんらい</rt></ruby><ruby>関係<rt>かんけい</rt></ruby>を<ruby>築<rt>きず</rt></ruby>く<ruby>企業<rt>きぎょう</rt></ruby>こそ、これからの<ruby>時代<rt>じだい</rt></ruby>に<ruby>選<rt>えら</rt></ruby>ばれ<ruby>続<rt>つづ</rt></ruby>けるだろう。<ruby>消費者<rt>しょうひしゃ</rt></ruby>の<ruby>側<rt>がわ</rt></ruby>も、<ruby>購入<rt>こうにゅう</rt></ruby><ruby>時<rt>じ</rt></ruby>の<ruby>安<rt>やす</rt></ruby>さだけでなく「<ruby>直<rt>なお</rt></ruby>しながら<ruby>長<rt>なが</rt></ruby>く<ruby>使<rt>つか</rt></ruby>えるか」を<ruby>選択<rt>せんたく</rt></ruby>の<ruby>基準<rt>きじゅん</rt></ruby>に<ruby>加<rt>くわ</rt></ruby>える<ruby>意識<rt>いしき</rt></ruby><ruby>改革<rt>かいかく</rt></ruby>が<ruby>求<rt>もと</rt></ruby>められている。',
    ],
    qs: [
      {
        type: 'detail',
        q: '「<ruby>修理<rt>しゅうり</rt></ruby>する<ruby>権利<rt>けんり</rt></ruby>」の<ruby>法制<rt>ほうせい</rt></ruby><ruby>化<rt>か</rt></ruby>で、メーカーに<ruby>求<rt>もと</rt></ruby>められる<ruby>取<rt>と</rt></ruby>り<ruby>組<rt>く</rt></ruby>みとして<ruby>本文<rt>ほんぶん</rt></ruby>に<ruby>挙<rt>あ</rt></ruby>げられているのはどれですか。',
        opts: [
          '<ruby>一定<rt>いってい</rt></ruby><ruby>期間<rt>きかん</rt></ruby>の<ruby>部品<rt>ぶひん</rt></ruby><ruby>保管<rt>ほかん</rt></ruby>や<ruby>修理<rt>しゅうり</rt></ruby>マニュアルの<ruby>公開<rt>こうかい</rt></ruby>を<ruby>行<rt>おこな</rt></ruby>うこと',
          '<ruby>防水<rt>ぼうすい</rt></ruby><ruby>機能<rt>きのう</rt></ruby>や<ruby>薄型<rt>うすがた</rt></ruby>デザインを<ruby>法律<rt>ほうりつ</rt></ruby>で<ruby>全面<rt>ぜんめん</rt></ruby><ruby>禁止<rt>きんし</rt></ruby>すること',
          '<ruby>地域<rt>ちいき</rt></ruby>の<ruby>修理<rt>しゅうり</rt></ruby><ruby>店<rt>てん</rt></ruby>をすべてメーカー<ruby>直営<rt>ちょくえい</rt></ruby>に<ruby>統合<rt>とうごう</rt></ruby>すること',
          '<ruby>故障<rt>こしょう</rt></ruby>したすべての<ruby>製品<rt>せいひん</rt></ruby>を<ruby>無料<rt>むりょう</rt></ruby>で<ruby>新品<rt>しんぴん</rt></ruby>と<ruby>交換<rt>こうかん</rt></ruby>すること',
        ],
        a: 0,
        d: 'Paragraf 2: メーカーに<ruby>一定<rt>いってい</rt></ruby><ruby>期間<rt>きかん</rt></ruby>の<ruby>部品<rt>ぶひん</rt></ruby><ruby>保管<rt>ほかん</rt></ruby>や<ruby>修理<rt>しゅうり</rt></ruby>マニュアルの<ruby>公開<rt>こうかい</rt></ruby>を<ruby>義務<rt>ぎむ</rt></ruby>づけ。',
      },
      {
        type: 'alasan',
        q: '<ruby>企業<rt>きぎょう</rt></ruby><ruby>側<rt>がわ</rt></ruby>が「<ruby>修理<rt>しゅうり</rt></ruby>する<ruby>権利<rt>けんり</rt></ruby>」に<ruby>対<rt>たい</rt></ruby>して<ruby>慎重<rt>しんちょう</rt></ruby>な<ruby>姿勢<rt>しせい</rt></ruby>を<ruby>示<rt>しめ</rt></ruby>す<ruby>理由<rt>りゆう</rt></ruby>に<ruby>含<rt>ふく</rt></ruby>まれていないものはどれですか。',
        opts: [
          '<ruby>新品<rt>しんぴん</rt></ruby>の<ruby>販売<rt>はんばい</rt></ruby><ruby>減少<rt>げんしょう</rt></ruby>で<ruby>開発<rt>かいはつ</rt></ruby><ruby>投資<rt>とうし</rt></ruby>の<ruby>回収<rt>かいしゅう</rt></ruby>が<ruby>難<rt>むずか</rt></ruby>しくなる<ruby>懸念<rt>けねん</rt></ruby>があること',
          '<ruby>消費<rt>しょうひ</rt></ruby><ruby>者<rt>しゃ</rt></ruby>が<ruby>全員<rt>ぜんいん</rt></ruby><ruby>自分<rt>じぶん</rt></ruby>で<ruby>電子<rt>でんし</rt></ruby><ruby>回路<rt>かいろ</rt></ruby>を<ruby>設計<rt>せっけい</rt></ruby>したがるようになること',
          '<ruby>防水<rt>ぼうすい</rt></ruby><ruby>性<rt>せい</rt></ruby>や<ruby>薄型<rt>うすがた</rt></ruby><ruby>化<rt>か</rt></ruby>の<ruby>性能<rt>せいのう</rt></ruby>と<ruby>分解<rt>ぶんかい</rt></ruby>しやすさの<ruby>両立<rt>りょうりつ</rt></ruby>が<ruby>難<rt>むずか</rt></ruby>しいこと',
          '<ruby>非<rt>ひ</rt></ruby><ruby>正規<rt>せいき</rt></ruby><ruby>業者<rt>ぎょうしゃ</rt></ruby>による<ruby>修理<rt>しゅうり</rt></ruby>で<ruby>安全<rt>あんぜん</rt></ruby><ruby>面<rt>めん</rt></ruby>のリスクが<ruby>高<rt>たか</rt></ruby>まること',
        ],
        a: 1,
        d: 'Paragraf 3 menyebutkan tantangan desain tipis/tahan air, risiko keamanan perbaikan tidak resmi, dan kekhawatiran balik modal R&D; bukan soal konsumen merancang sirkuit sendiri.',
      },
      {
        type: 'mainidea',
        q: 'この<ruby>文章<rt>ぶんしょう</rt></ruby>で<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>最<rt>もっと</rt></ruby>も<ruby>主張<rt>しゅちょう</rt></ruby>したいことはどれですか。',
        opts: [
          '<ruby>修理<rt>しゅうり</rt></ruby>の<ruby>義務<rt>ぎむ</rt></ruby><ruby>化<rt>か</rt></ruby>はメーカーの<ruby>開発<rt>かいはつ</rt></ruby><ruby>投資<rt>とうし</rt></ruby>や<ruby>安全<rt>あんぜん</rt></ruby><ruby>面<rt>めん</rt></ruby>の<ruby>負担<rt>ふたん</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きいため、<ruby>法制<rt>ほうせい</rt></ruby><ruby>化<rt>か</rt></ruby>は<ruby>見送<rt>みおく</rt></ruby>るべきだ',
          '<ruby>非<rt>ひ</rt></ruby><ruby>正規<rt>せいき</rt></ruby><ruby>修理<rt>しゅうり</rt></ruby>による<ruby>発火<rt>はっか</rt></ruby><ruby>事故<rt>じこ</rt></ruby>を<ruby>防<rt>ふせ</rt></ruby>ぐため、<ruby>故障<rt>こしょう</rt></ruby>した<ruby>家電<rt>かでん</rt></ruby>は<ruby>修理<rt>しゅうり</rt></ruby>せず<ruby>新品<rt>しんぴん</rt></ruby>に<ruby>買<rt>か</rt></ruby>い<ruby>替<rt>か</rt></ruby>えるのがよい',
          '<ruby>企業<rt>きぎょう</rt></ruby>は<ruby>長<rt>なが</rt></ruby>く<ruby>使<rt>つか</rt></ruby>える<ruby>設計<rt>せっけい</rt></ruby>と<ruby>継続<rt>けいぞく</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>保守<rt>ほしゅ</rt></ruby>で<ruby>価値<rt>かち</rt></ruby>を<ruby>生<rt>う</rt></ruby>み、<ruby>消費<rt>しょうひ</rt></ruby><ruby>者<rt>しゃ</rt></ruby>も<ruby>修理<rt>しゅうり</rt></ruby>しやすさを<ruby>選<rt>えら</rt></ruby>ぶ<ruby>基準<rt>きじゅん</rt></ruby>にすべきだ',
          '<ruby>深刻<rt>しんこく</rt></ruby><ruby>化<rt>か</rt></ruby>する<ruby>資源<rt>しげん</rt></ruby><ruby>制約<rt>せいやく</rt></ruby>と<ruby>環境<rt>かんきょう</rt></ruby><ruby>負荷<rt>ふか</rt></ruby>を<ruby>減<rt>へ</rt></ruby>らすには、<ruby>現代<rt>げんだい</rt></ruby>の<ruby>家電<rt>かでん</rt></ruby><ruby>製品<rt>せいひん</rt></ruby>やスマホの<ruby>使用<rt>しよう</rt></ruby><ruby>自体<rt>じたい</rt></ruby>をやめるしかない',
        ],
        a: 2,
        d: 'Paragraf 4 menekankan pergeseran model bisnis perusahaan ke desain awet + layanan pemeliharaan serta kesadaran konsumen memilih produk yang dapat diperbaiki.',
      },
    ],
  },
  {
    id: 'r34',
    lv: 'Panjang',
    kind: 'Esai Panjang JLPT N2 (Masyarakat & Karier)',
    title: '「学び直し」が個人のキャリアに与える意味',
    titleRuby: '「<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>し」が<ruby>個人<rt>こじん</rt></ruby>のキャリアに<ruby>与<rt>あた</rt></ruby>える<ruby>意味<rt>いみ</rt></ruby>',
    paras: [
      '<ruby>技術<rt>ぎじゅつ</rt></ruby><ruby>革新<rt>かくしん</rt></ruby>や<ruby>産業<rt>さんぎょう</rt></ruby><ruby>構造<rt>こうぞう</rt></ruby>の<ruby>変化<rt>へんか</rt></ruby>が<ruby>加速<rt>かそく</rt></ruby>する<ruby>現代<rt>げんだい</rt></ruby>において、<ruby>社会人<rt>しゃかいじん</rt></ruby>になってからも<ruby>新<rt>あら</rt></ruby>たな<ruby>知識<rt>ちしき</rt></ruby>や<ruby>技能<rt>ぎのう</rt></ruby>を<ruby>習得<rt>しゅうとく</rt></ruby>する「<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>し（リスキリング）」への<ruby>関心<rt>かんしん</rt></ruby>が<ruby>高<rt>たか</rt></ruby>まっている。<ruby>学校<rt>がっこう</rt></ruby>を<ruby>卒業<rt>そつぎょう</rt></ruby>して<ruby>一度<rt>いちど</rt></ruby><ruby>身<rt>み</rt></ruby>につけた<ruby>専門性<rt>せんもんせい</rt></ruby>だけで、<ruby>定年<rt>ていねん</rt></ruby>まで<ruby>働<rt>はたら</rt></ruby>き<ruby>続<rt>つづ</rt></ruby>けることが<ruby>難<rt>むずか</rt></ruby>しくなったからだ。',
      'ところが、<ruby>各種<rt>かくしゅ</rt></ruby>の<ruby>意識<rt>いしき</rt></ruby><ruby>調査<rt>ちょうさ</rt></ruby>を<ruby>見<rt>み</rt></ruby>ると、「<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>しの<ruby>必要性<rt>ひつようせい</rt></ruby>は<ruby>感<rt>かん</rt></ruby>じているが、<ruby>実際<rt>じっさい</rt></ruby>には<ruby>行動<rt>こうどう</rt></ruby>に<ruby>移<rt>うつ</rt></ruby>せていない」という<ruby>人<rt>ひと</rt></ruby>が<ruby>大半<rt>たいはん</rt></ruby>を<ruby>占<rt>し</rt></ruby>める。<ruby>理由<rt>りゆう</rt></ruby>としては「<ruby>時間<rt>じかん</rt></ruby>や<ruby>費用<rt>ひよう</rt></ruby>の<ruby>余裕<rt>よゆう</rt></ruby>がない」という<ruby>現実的<rt>げんじつてき</rt></ruby>な<ruby>壁<rt>かべ</rt></ruby>に<ruby>加<rt>くわ</rt></ruby>え、「<ruby>何<rt>なに</rt></ruby>を<ruby>学<rt>まな</rt></ruby>べば<ruby>将来<rt>しょうらい</rt></ruby>に<ruby>役立<rt>やくだ</rt></ruby>つのか<ruby>分<rt>わ</rt></ruby>からない」という<ruby>不安<rt>ふあん</rt></ruby>が<ruby>多<rt>おお</rt></ruby>く<ruby>挙<rt>あ</rt></ruby>げられている。',
      'ここで<ruby>注意<rt>ちゅうい</rt></ruby>したいのは、<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>しを「<ruby>流行<rt>りゅうこう</rt></ruby>の<ruby>資格<rt>しかく</rt></ruby>を<ruby>手<rt>て</rt></ruby>に<ruby>入<rt>い</rt></ruby>れること」と<ruby>狭<rt>せま</rt></ruby>く<ruby>捉<rt>とら</rt></ruby>えすぎない<ruby>点<rt>てん</rt></ruby>だ。<ruby>人気<rt>にんき</rt></ruby>の<ruby>分野<rt>ぶんや</rt></ruby>に<ruby>焦<rt>あせ</rt></ruby>って<ruby>飛<rt>と</rt></ruby>びついても、<ruby>自分<rt>じぶん</rt></ruby>の<ruby>興味<rt>きょうみ</rt></ruby>やこれまでの<ruby>経験<rt>けいけん</rt></ruby>と<ruby>結<rt>むす</rt></ruby>びつかなければ、<ruby>継続<rt>けいぞく</rt></ruby>することは<ruby>難<rt>むずか</rt></ruby>しい。むしろ、<ruby>今<rt>いま</rt></ruby>の<ruby>仕事<rt>しごと</rt></ruby>の<ruby>中<rt>なか</rt></ruby>で「もっとこうできたら<ruby>良<rt>よ</rt></ruby>いのに」と<ruby>感<rt>かん</rt></ruby>じる<ruby>小<rt>ちい</rt></ruby>さな<ruby>課題<rt>かだい</rt></ruby>を<ruby>出発点<rt>しゅっぱつてん</rt></ruby>にし、<ruby>既存<rt>きそん</rt></ruby>の<ruby>強<rt>つよ</rt></ruby>みに<ruby>新<rt>あたら</rt></ruby>しい<ruby>技能<rt>ぎのう</rt></ruby>を<ruby>掛<rt>か</rt></ruby>け<ruby>合<rt>あ</rt></ruby>わせる<ruby>方<rt>ほう</rt></ruby>が、<ruby>独自<rt>どくじ</rt></ruby>の<ruby>価値<rt>かち</rt></ruby>を<ruby>生<rt>う</rt></ruby>み<ruby>出<rt>だ</rt></ruby>しやすい。',
      'また、<ruby>学<rt>まな</rt></ruby>びの<ruby>成果<rt>せいか</rt></ruby>はすぐに<ruby>昇進<rt>しょうしん</rt></ruby>や<ruby>年収<rt>ねんしゅう</rt></ruby>アップといった<ruby>目<rt>め</rt></ruby>に<ruby>見<rt>み</rt></ruby>える<ruby>形<rt>かたち</rt></ruby>で<ruby>現<rt>あらわ</rt></ruby>れるとは<ruby>限<rt>かぎ</rt></ruby>らない。それでも、<ruby>変化<rt>へんか</rt></ruby>に<ruby>対<rt>たい</rt></ruby>して<ruby>自分<rt>じぶん</rt></ruby>から<ruby>舵<rt>かじ</rt></ruby>を<ruby>切<rt>き</rt></ruby>れるという<ruby>手応<rt>てごた</rt></ruby>えは、<ruby>先<rt>さき</rt></ruby>の<ruby>見通<rt>みとお</rt></ruby>しにくい<ruby>時代<rt>じだい</rt></ruby>において<ruby>何<rt>なに</rt></ruby>よりの<ruby>安心感<rt>あんしんかん</rt></ruby>となる。<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>しとは、<ruby>会社<rt>かいしゃ</rt></ruby>に<ruby>言<rt>い</rt></ruby>われて<ruby>義務的<rt>ぎむてき</rt></ruby>にこなす<ruby>課題<rt>かだい</rt></ruby>ではなく、<ruby>自分<rt>じぶん</rt></ruby>の<ruby>選択肢<rt>せんたくし</rt></ruby>を<ruby>広<rt>ひろ</rt></ruby>げ<ruby>続<rt>つづ</rt></ruby>けるための<ruby>自律的<rt>じりつてき</rt></ruby>な<ruby>習慣<rt>しゅうかん</rt></ruby>なのである。',
    ],
    qs: [
      {
        type: 'detail',
        q: '<ruby>調査<rt>ちょうさ</rt></ruby>で「<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>しを<ruby>行動<rt>こうどう</rt></ruby>に<ruby>移<rt>うつ</rt></ruby>せていない」<ruby>理由<rt>りゆう</rt></ruby>として<ruby>挙<rt>あ</rt></ruby>げられているのはどれですか。',
        opts: [
          '<ruby>多忙<rt>たぼう</rt></ruby>な<ruby>社会<rt>しゃかい</rt></ruby><ruby>人<rt>じん</rt></ruby>が<ruby>働<rt>はたら</rt></ruby>きながら<ruby>参加<rt>さんか</rt></ruby>できる<ruby>実用<rt>じつよう</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>講座<rt>こうざ</rt></ruby>が<ruby>身近<rt>みぢか</rt></ruby>にほとんど<ruby>見<rt>み</rt></ruby>つからないこと',
          '<ruby>一度<rt>いちど</rt></ruby><ruby>学校<rt>がっこう</rt></ruby>を<ruby>卒業<rt>そつぎょう</rt></ruby>してから<ruby>新<rt>あら</rt></ruby>たな<ruby>専門<rt>せんもん</rt></ruby><ruby>技能<rt>ぎのう</rt></ruby>を<ruby>身<rt>み</rt></ruby>につけることは<ruby>不可能<rt>ふかのう</rt></ruby>だと<ruby>分<rt>わ</rt></ruby>かっていること',
          '<ruby>本業<rt>ほんぎょう</rt></ruby>に<ruby>専念<rt>せんねん</rt></ruby>させるため<ruby>多<rt>おお</rt></ruby>くの<ruby>会社<rt>かいしゃ</rt></ruby>から<ruby>個人<rt>こじん</rt></ruby>の<ruby>自主<rt>じしゅ</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>学習<rt>がくしゅう</rt></ruby>が<ruby>全面<rt>ぜんめん</rt></ruby><ruby>的<rt>てき</rt></ruby>に<ruby>禁止<rt>きんし</rt></ruby>されていること',
          '<ruby>時間<rt>じかん</rt></ruby>や<ruby>費用<rt>ひよう</rt></ruby>の<ruby>余裕<rt>よゆう</rt></ruby>がないことに<ruby>加<rt>くわ</rt></ruby>え、<ruby>何<rt>なに</rt></ruby>を<ruby>学<rt>まな</rt></ruby>べば<ruby>役立<rt>やくだ</rt></ruby>つか<ruby>分<rt>わ</rt></ruby>からない<ruby>不安<rt>ふあん</rt></ruby>があること',
        ],
        a: 3,
        d: 'Paragraf 2: <ruby>時間<rt>じかん</rt></ruby>や<ruby>費用<rt>ひよう</rt></ruby>の<ruby>余裕<rt>よゆう</rt></ruby>がないという<ruby>壁<rt>かべ</rt></ruby>に<ruby>加<rt>くわ</rt></ruby>え、<ruby>何<rt>なに</rt></ruby>を<ruby>学<rt>まな</rt></ruby>べば<ruby>将来<rt>しょうらい</rt></ruby>に<ruby>役立<rt>やくだ</rt></ruby>つのか<ruby>分<rt>わ</rt></ruby>からないという<ruby>不安<rt>ふあん</rt></ruby>。',
      },
      {
        type: 'infer',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>勧<rt>すす</rt></ruby>める「<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>し」の<ruby>始<rt>はじ</rt></ruby>め<ruby>方<rt>かた</rt></ruby>に<ruby>最<rt>もっと</rt></ruby>も<ruby>近<rt>ちか</rt></ruby>いのはどれですか。',
        opts: [
          '<ruby>今<rt>いま</rt></ruby>の<ruby>仕事<rt>しごと</rt></ruby>で<ruby>感<rt>かん</rt></ruby>じる<ruby>小<rt>ちい</rt></ruby>さな<ruby>課題<rt>かだい</rt></ruby>を<ruby>出発<rt>しゅっぱつ</rt></ruby><ruby>点<rt>てん</rt></ruby>に、<ruby>自分<rt>じぶん</rt></ruby>の<ruby>既存<rt>きそん</rt></ruby>の<ruby>強<rt>つよ</rt></ruby>みと<ruby>新<rt>あたら</rt></ruby>しい<ruby>技能<rt>ぎのう</rt></ruby>を<ruby>掛<rt>か</rt></ruby>け<ruby>合<rt>あ</rt></ruby>わせる',
          '<ruby>現在<rt>げんざい</rt></ruby>の<ruby>業務<rt>ぎょうむ</rt></ruby>との<ruby>関連<rt>かんれん</rt></ruby>を<ruby>問<rt>と</rt></ruby>わず、すぐ<ruby>年収<rt>ねんしゅう</rt></ruby>が<ruby>上<rt>あ</rt></ruby>がる<ruby>保証<rt>ほしょう</rt></ruby>がある<ruby>分野<rt>ぶんや</rt></ruby>を<ruby>選<rt>えら</rt></ruby>んで<ruby>集中<rt>しゅうちゅう</rt></ruby><ruby>的<rt>てき</rt></ruby>に<ruby>投資<rt>とうし</rt></ruby>する',
          'これまでの<ruby>職務<rt>しょくむ</rt></ruby><ruby>経験<rt>けいけん</rt></ruby>や<ruby>専門<rt>せんもん</rt></ruby><ruby>性<rt>せい</rt></ruby>を<ruby>一度<rt>いちど</rt></ruby><ruby>手放<rt>てばな</rt></ruby>して、ゼロから<ruby>新<rt>あたら</rt></ruby>しい<ruby>別<rt>べつ</rt></ruby><ruby>業界<rt>ぎょうかい</rt></ruby>への<ruby>転職<rt>てんしょく</rt></ruby>に<ruby>挑戦<rt>ちょうせん</rt></ruby>する',
          '<ruby>自分<rt>じぶん</rt></ruby>の<ruby>興味<rt>きょうみ</rt></ruby>やこれまでの<ruby>経験<rt>けいけん</rt></ruby>に<ruby>関係<rt>かんけい</rt></ruby>なく、<ruby>周囲<rt>しゅうい</rt></ruby>で<ruby>最<rt>もっと</rt></ruby>も<ruby>流行<rt>りゅうこう</rt></ruby>している<ruby>資格<rt>しかく</rt></ruby>を<ruby>選<rt>えら</rt></ruby>んで<ruby>受験<rt>じゅけん</rt></ruby>する',
        ],
        a: 0,
        d: 'Paragraf 3: <ruby>今<rt>いま</rt></ruby>の<ruby>仕事<rt>しごと</rt></ruby>の<ruby>中<rt>なか</rt></ruby>で<ruby>感<rt>かん</rt></ruby>じる<ruby>小<rt>ちい</rt></ruby>さな<ruby>課題<rt>かだい</rt></ruby>を<ruby>出発<rt>しゅっぱつ</rt></ruby><ruby>点<rt>てん</rt></ruby>にし、<ruby>既存<rt>きそん</rt></ruby>の<ruby>強<rt>つよ</rt></ruby>みに<ruby>新<rt>あたら</rt></ruby>しい<ruby>技能<rt>ぎのう</rt></ruby>を<ruby>掛<rt>か</rt></ruby>け<ruby>合<rt>あ</rt></ruby>わせる<ruby>方<rt>ほう</rt></ruby>が<ruby>独自<rt>どくじ</rt></ruby>の<ruby>価値<rt>かち</rt></ruby>を<ruby>生<rt>う</rt></ruby>み<ruby>出<rt>だ</rt></ruby>しやすい。',
      },
      {
        type: 'mainidea',
        q: '<ruby>筆者<rt>ひっしゃ</rt></ruby>は「<ruby>学<rt>まな</rt></ruby>び<ruby>直<rt>なお</rt></ruby>し」をどのようなものとして<ruby>位置<rt>いち</rt></ruby>づけていますか。',
        opts: [
          '<ruby>管理<rt>かんり</rt></ruby><ruby>職<rt>しょく</rt></ruby>への<ruby>昇進<rt>しょうしん</rt></ruby>や<ruby>評価<rt>ひょうか</rt></ruby>のために<ruby>会社<rt>かいしゃ</rt></ruby>から<ruby>義務<rt>ぎむ</rt></ruby><ruby>的<rt>てき</rt></ruby>に<ruby>課<rt>か</rt></ruby>される<ruby>一時<rt>いちじ</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>試験<rt>しけん</rt></ruby>',
          '<ruby>先<rt>さき</rt></ruby>の<ruby>見通<rt>みとお</rt></ruby>しにくい<ruby>時代<rt>じだい</rt></ruby>に<ruby>自分<rt>じぶん</rt></ruby>の<ruby>選択肢<rt>せんたくし</rt></ruby>を<ruby>広<rt>ひろ</rt></ruby>げ<ruby>続<rt>つづ</rt></ruby>けるための<ruby>自律<rt>じりつ</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>習慣<rt>しゅうかん</rt></ruby>',
          '<ruby>現役<rt>げんえき</rt></ruby><ruby>世代<rt>せだい</rt></ruby>には<ruby>不要<rt>ふよう</rt></ruby>で、<ruby>定年<rt>ていねん</rt></ruby><ruby>退職<rt>たいしょく</rt></ruby><ruby>後<rt>ご</rt></ruby>に<ruby>趣味<rt>しゅみ</rt></ruby>として<ruby>始<rt>はじ</rt></ruby>めるゆとりの<ruby>余暇<rt>よか</rt></ruby><ruby>活動<rt>かつどう</rt></ruby>',
          '<ruby>専門<rt>せんもん</rt></ruby><ruby>性<rt>せい</rt></ruby>が<ruby>定着<rt>ていちゃく</rt></ruby>していない<ruby>新入<rt>しんにゅう</rt></ruby><ruby>社員<rt>しゃいん</rt></ruby>が<ruby>最初<rt>さいしょ</rt></ruby>の<ruby>数<rt>すう</rt></ruby><ruby>年<rt>ねん</rt></ruby>に<ruby>取<rt>と</rt></ruby>り<ruby>組<rt>く</rt></ruby>めばよい<ruby>基礎<rt>きそ</rt></ruby><ruby>研修<rt>けんしゅう</rt></ruby>',
        ],
        a: 1,
        d: 'Paragraf 4: <ruby>自分<rt>じぶん</rt></ruby>の<ruby>選択肢<rt>せんたくし</rt></ruby>を<ruby>広<rt>ひろ</rt></ruby>げ<ruby>続<rt>つづ</rt></ruby>けるための<ruby>自律<rt>じりつ</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>習慣<rt>しゅうかん</rt></ruby>なのである。',
      },
    ],
  },

  // ===== PERBANDINGAN DUA TEKS (統合理解, 5 paket: Teks A vs Teks B) =====
  {
    id: 'r23',
    lv: 'Perbandingan',
    kind: 'Perbandingan Dua Teks (統合理解)',
    title: '電子書籍か、紙の本か',
    titleRuby: '<ruby>電子書籍<rt>でんししょせき</rt></ruby>か、<ruby>紙<rt>かみ</rt></ruby>の<ruby>本<rt>ほん</rt></ruby>か',
    labelA: 'Teks A（電子書籍派）',
    labelB: 'Teks B（紙の本派）',
    paras: [
      '<ruby>通勤<rt>つうきん</rt></ruby><ruby>電車<rt>でんしゃ</rt></ruby>の<ruby>中<rt>なか</rt></ruby>や<ruby>出張<rt>しゅっちょう</rt></ruby><ruby>先<rt>さき</rt></ruby>で<ruby>読書<rt>どくしょ</rt></ruby>をする<ruby>私<rt>わたし</rt></ruby>にとって、<ruby>電子書籍<rt>でんししょせき</rt></ruby>は<ruby>手放<rt>てばな</rt></ruby>せない<ruby>存在<rt>そんざい</rt></ruby>だ。<ruby>何百冊<rt>なんびゃくさつ</rt></ruby>もの<ruby>本<rt>ほん</rt></ruby>を<ruby>軽<rt>かる</rt></ruby>い<ruby>端末<rt>たんまつ</rt></ruby>1<ruby>台<rt>だい</rt></ruby>に<ruby>収<rt>おさ</rt></ruby>められ、<ruby>部屋<rt>へや</rt></ruby>の<ruby>本棚<rt>ほんだな</rt></ruby>を<ruby>圧迫<rt>あっぱく</rt></ruby>することもない。さらに、<ruby>文字<rt>もじ</rt></ruby>の<ruby>大<rt>おお</rt></ruby>きさを<ruby>自由<rt>じゆう</rt></ruby>に<ruby>変<rt>か</rt></ruby>えられたり、<ruby>知<rt>し</rt></ruby>らない<ruby>言葉<rt>ことば</rt></ruby>をすぐ<ruby>辞書<rt>じしょ</rt></ruby>で<ruby>引<rt>ひ</rt></ruby>けたりする<ruby>点<rt>てん</rt></ruby>も<ruby>大<rt>おお</rt></ruby>きな<ruby>魅力<rt>みりょく</rt></ruby>である。もちろん<ruby>電池<rt>でんち</rt></ruby><ruby>切<rt>ぎ</rt></ruby>れの<ruby>心配<rt>しんぱい</rt></ruby>はあるが、<ruby>総合的<rt>そうごうてき</rt></ruby>な<ruby>快適<rt>かいてき</rt></ruby>さは<ruby>紙<rt>かみ</rt></ruby>を<ruby>上回<rt>うわまわ</rt></ruby>ると<ruby>感<rt>かん</rt></ruby>じている。',
    ],
    parasB: [
      '<ruby>電子書籍<rt>でんししょせき</rt></ruby>の<ruby>携帯性<rt>けいたいせい</rt></ruby>や<ruby>検索<rt>けんさく</rt></ruby><ruby>機能<rt>きのう</rt></ruby>が<ruby>優<rt>すぐ</rt></ruby>れていることは<ruby>認<rt>みと</rt></ruby>める。しかし、<ruby>専門書<rt>せんもんしょ</rt></ruby>や<ruby>資格<rt>しかく</rt></ruby>の<ruby>参考書<rt>さんこうしょ</rt></ruby>をじっくり<ruby>学<rt>まな</rt></ruby>ぶときは、やはり<ruby>紙<rt>かみ</rt></ruby>の<ruby>本<rt>ほん</rt></ruby>が<ruby>圧倒的<rt>あっとうてき</rt></ruby>に<ruby>使<rt>つか</rt></ruby>いやすい。<ruby>前<rt>まえ</rt></ruby>のページと<ruby>後<rt>うし</rt></ruby>ろのページを<ruby>素早<rt>すばや</rt></ruby>く<ruby>行<rt>い</rt></ruby>き<ruby>来<rt>き</rt></ruby>でき、<ruby>余白<rt>よはく</rt></ruby>に<ruby>ペン<rt>ぺん</rt></ruby>で<ruby>書<rt>か</rt></ruby>き<ruby>込<rt>こ</rt></ruby>むことで<ruby>内容<rt>ないよう</rt></ruby>が<ruby>頭<rt>あたま</rt></ruby>に<ruby>入<rt>はい</rt></ruby>りやすいからだ。<ruby>本<rt>ほん</rt></ruby>の<ruby>厚<rt>あつ</rt></ruby>みで「あとどれくらいで<ruby>読<rt>よ</rt></ruby>み<ruby>終<rt>お</rt></ruby>わるか」を<ruby>実感<rt>じっかん</rt></ruby>できるのも<ruby>紙<rt>かみ</rt></ruby>ならではの<ruby>良<rt>よ</rt></ruby>さだ。',
    ],
    qs: [
      {
        type: 'compare',
        q: 'Teks AとTeks Bのどちらにも<ruby>共通<rt>きょうつう</rt></ruby>して<ruby>認<rt>みと</rt></ruby>められている<ruby>電子<rt>でんし</rt></ruby><ruby>書籍<rt>しょせき</rt></ruby>の<ruby>利点<rt>りてん</rt></ruby>はどれですか。',
        opts: [
          '<ruby>余白<rt>よはく</rt></ruby>にペンで<ruby>自由<rt>じゆう</rt></ruby>に<ruby>書<rt>か</rt></ruby>き<ruby>込<rt>こ</rt></ruby>めること',
          'ページの<ruby>前後<rt>ぜんご</rt></ruby>を<ruby>素早<rt>すばや</rt></ruby>く<ruby>行<rt>い</rt></ruby>き<ruby>来<rt>き</rt></ruby>できること',
          '<ruby>持<rt>も</rt></ruby>ち<ruby>運<rt>はこ</rt></ruby>びやすさ（<ruby>携帯<rt>けいたい</rt></ruby><ruby>性<rt>せい</rt></ruby>）や<ruby>検索<rt>けんさく</rt></ruby>の<ruby>便利<rt>べんり</rt></ruby>さ',
          '<ruby>電池<rt>でんち</rt></ruby><ruby>切<rt>ぎ</rt></ruby>れを<ruby>気<rt>き</rt></ruby>にせず<ruby>長<rt>なが</rt></ruby>く<ruby>読<rt>よ</rt></ruby>めること',
        ],
        a: 2,
        d: 'Baik Teks A (<ruby>軽<rt>かる</rt></ruby>くて<ruby>何百<rt>なんびゃく</rt></ruby><ruby>冊<rt>さつ</rt></ruby>も<ruby>収<rt>おさ</rt></ruby>められ、<ruby>辞書<rt>じしょ</rt></ruby><ruby>引<rt>び</rt></ruby>き<ruby>可能<rt>かのう</rt></ruby>) maupun Teks B (<ruby>携帯<rt>けいたい</rt></ruby><ruby>性<rt>せい</rt></ruby>や<ruby>検索<rt>けんさく</rt></ruby><ruby>機能<rt>きのう</rt></ruby>が<ruby>優<rt>すぐ</rt></ruby>れていることは<ruby>認<rt>みと</rt></ruby>める) mengakui kepraktisan bawa & pencarian.',
      },
      {
        type: 'compare',
        q: 'Teks Bの<ruby>筆者<rt>ひっしゃ</rt></ruby>が<ruby>紙<rt>かみ</rt></ruby>の<ruby>本<rt>ほん</rt></ruby>を<ruby>推<rt>お</rt></ruby>す<ruby>最<rt>もっと</rt></ruby>も<ruby>大<rt>おお</rt></ruby>きな<ruby>理由<rt>りゆう</rt></ruby>はどれですか。',
        opts: [
          '<ruby>読<rt>よ</rt></ruby>み<ruby>終<rt>お</rt></ruby>わった<ruby>専門<rt>せんもん</rt></ruby><ruby>書<rt>しょ</rt></ruby>を<ruby>本棚<rt>ほんだな</rt></ruby>に<ruby>並<rt>なら</rt></ruby>べると<ruby>部屋<rt>へや</rt></ruby><ruby>全体<rt>ぜんたい</rt></ruby>がおしゃれに<ruby>見<rt>み</rt></ruby>えるから',
          '<ruby>小<rt>ちい</rt></ruby>さな<ruby>注釈<rt>ちゅうしゃく</rt></ruby>や<ruby>図表<rt>ずひょう</rt></ruby>の<ruby>文字<rt>もじ</rt></ruby>の<ruby>大<rt>おお</rt></ruby>きさを<ruby>画面<rt>がめん</rt></ruby><ruby>上<rt>じょう</rt></ruby>で<ruby>自由<rt>じゆう</rt></ruby>に<ruby>拡大<rt>かくだい</rt></ruby>して<ruby>読<rt>よ</rt></ruby>めるから',
          '<ruby>専門<rt>せんもん</rt></ruby><ruby>書<rt>しょ</rt></ruby>や<ruby>参考<rt>さんこう</rt></ruby><ruby>書<rt>しょ</rt></ruby>は<ruby>電子<rt>でんし</rt></ruby><ruby>書籍<rt>しょせき</rt></ruby><ruby>版<rt>ばん</rt></ruby>より<ruby>紙<rt>かみ</rt></ruby>の<ruby>本<rt>ほん</rt></ruby>の<ruby>方<rt>ほう</rt></ruby>が<ruby>値段<rt>ねだん</rt></ruby>が<ruby>安<rt>やす</rt></ruby>いから',
          'ページの<ruby>往復<rt>おうふく</rt></ruby>や<ruby>書<rt>か</rt></ruby>き<ruby>込<rt>こ</rt></ruby>みがしやすく、<ruby>学習<rt>がくしゅう</rt></ruby><ruby>内容<rt>ないよう</rt></ruby>が<ruby>頭<rt>あたま</rt></ruby>に<ruby>残<rt>のこ</rt></ruby>りやすいから',
        ],
        a: 3,
        d: 'Teks B menekankan kemudahan bolak-balik halaman dan menulis catatan di margin saat belajar buku referensi.',
      },
    ],
  },
  {
    id: 'r24',
    lv: 'Perbandingan',
    kind: 'Perbandingan Dua Teks (統合理解)',
    title: '在宅勤務と出社勤務',
    titleRuby: '<ruby>在宅<rt>ざいたく</rt></ruby><ruby>勤務<rt>きんむ</rt></ruby>と<ruby>出社<rt>しゅっしゃ</rt></ruby><ruby>勤務<rt>きんむ</rt></ruby>',
    labelA: 'Teks A（在宅勤務の視点）',
    labelB: 'Teks B（出社勤務の視点）',
    paras: [
      '<ruby>在宅<rt>ざいたく</rt></ruby><ruby>勤務<rt>きんむ</rt></ruby>を<ruby>導入<rt>どうにゅう</rt></ruby>してから、<ruby>毎日<rt>まいにち</rt></ruby><ruby>往復<rt>おうふく</rt></ruby>2<ruby>時間<rt>じかん</rt></ruby>の<ruby>通勤<rt>つうきん</rt></ruby>がなくなり、<ruby>育児<rt>いくじ</rt></ruby>や<ruby>自己<rt>じこ</rt></ruby><ruby>学習<rt>がくしゅう</rt></ruby>の<ruby>時間<rt>じかん</rt></ruby>を<ruby>確保<rt>かくほ</rt></ruby>できるようになった。<ruby>資料<rt>しりょう</rt></ruby><ruby>作成<rt>さくせい</rt></ruby>など<ruby>一人<rt>ひとり</rt></ruby>で<ruby>集中<rt>しゅうちゅう</rt></ruby>する<ruby>作業<rt>さぎょう</rt></ruby>は、<ruby>オフィス<rt>おふぃす</rt></ruby>よりも<ruby>効率<rt>こうりつ</rt></ruby>が<ruby>上<rt>あ</rt></ruby>がっている。ただ、<ruby>仕事<rt>しごと</rt></ruby>と<ruby>私生活<rt>しせいかつ</rt></ruby>の<ruby>切<rt>き</rt></ruby>り<ruby>替<rt>か</rt></ruby>えが<ruby>難<rt>むずか</rt></ruby>しく、つい<ruby>夜遅<rt>よるおそ</rt></ruby>くまで<ruby>パソコン<rt>ぱそこん</rt></ruby>を<ruby>見<rt>み</rt></ruby>てしまうのが<ruby>課題<rt>かだい</rt></ruby>だ。',
    ],
    parasB: [
      '<ruby>チーム<rt>ちーむ</rt></ruby>で<ruby>新<rt>あたら</rt></ruby>しい<ruby>企画<rt>きかく</rt></ruby>を<ruby>生<rt>う</rt></ruby>み<ruby>出<rt>だ</rt></ruby>すには、<ruby>同<rt>おな</rt></ruby>じ<ruby>空間<rt>くうかん</rt></ruby>で<ruby>顔<rt>かお</rt></ruby>を<ruby>合<rt>あ</rt></ruby>わせる<ruby>出社<rt>しゅっしゃ</rt></ruby><ruby>勤務<rt>きんむ</rt></ruby>の<ruby>価値<rt>かち</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きい。<ruby>特<rt>とく</rt></ruby>に<ruby>新入社員<rt>しんにゅうしゃいん</rt></ruby>は、<ruby>隣<rt>となり</rt></ruby>の<ruby>先輩<rt>せんぱい</rt></ruby>にちょっとした<ruby>疑問<rt>ぎもん</rt></ruby>をすぐ<ruby>質問<rt>しつもん</rt></ruby>できる<ruby>環境<rt>かんきょう</rt></ruby>の<ruby>方<rt>ほう</rt></ruby>が<ruby>成長<rt>せいちょう</rt></ruby>が<ruby>早<rt>はや</rt></ruby>い。とはいえ、<ruby>満員電車<rt>まんいんでんしゃ</rt></ruby>の<ruby>負担<rt>ふたん</rt></ruby>は<ruby>無視<rt>むし</rt></ruby>できないため、<ruby>業務<rt>ぎょうむ</rt></ruby><ruby>内容<rt>ないよう</rt></ruby>に<ruby>応<rt>おう</rt></ruby>じて<ruby>両者<rt>りょうしゃ</rt></ruby>を<ruby>組<rt>く</rt></ruby>み<ruby>合<rt>あ</rt></ruby>わせるのが<ruby>現実的<rt>げんじつてき</rt></ruby>だろう。',
    ],
    qs: [
      {
        type: 'compare',
        q: 'Teks AとTeks Bの<ruby>比較<rt>ひかく</rt></ruby>として<ruby>正<rt>ただ</rt></ruby>しいのはどれですか。',
        opts: [
          'Teks Aは<ruby>個人<rt>こじん</rt></ruby><ruby>作業<rt>さぎょう</rt></ruby>の<ruby>効率<rt>こうりつ</rt></ruby>と<ruby>時間<rt>じかん</rt></ruby><ruby>確保<rt>かくほ</rt></ruby>を<ruby>評価<rt>ひょうか</rt></ruby>し、Teks Bは<ruby>対面<rt>たいめん</rt></ruby>の<ruby>相談<rt>そうだん</rt></ruby>や<ruby>企画<rt>きかく</rt></ruby><ruby>創出<rt>そうしゅつ</rt></ruby>を<ruby>評価<rt>ひょうか</rt></ruby>している',
          'Teks AもTeks Bも、<ruby>満員<rt>まんいん</rt></ruby><ruby>電車<rt>でんしゃ</rt></ruby>での<ruby>通勤<rt>つうきん</rt></ruby><ruby>時間<rt>じかん</rt></ruby>こそが<ruby>仕事<rt>しごと</rt></ruby>への<ruby>切<rt>き</rt></ruby>り<ruby>替<rt>か</rt></ruby>えに<ruby>最<rt>もっと</rt></ruby>も<ruby>重要<rt>じゅうよう</rt></ruby>な<ruby>利点<rt>りてん</rt></ruby>だとしている',
          'Teks Aは<ruby>仕事<rt>しごと</rt></ruby>と<ruby>私生活<rt>しせいかつ</rt></ruby>の<ruby>切<rt>き</rt></ruby>り<ruby>替<rt>か</rt></ruby>えも<ruby>含<rt>ふく</rt></ruby>めて<ruby>在宅<rt>ざいたく</rt></ruby><ruby>勤務<rt>きんむ</rt></ruby>には<ruby>大<rt>おお</rt></ruby>きな<ruby>欠点<rt>けってん</rt></ruby>が<ruby>見当<rt>みあ</rt></ruby>たらないと<ruby>述<rt>の</rt></ruby>べている',
          'Teks Bは<ruby>新入<rt>しんにゅう</rt></ruby><ruby>社員<rt>しゃいん</rt></ruby>に<ruby>加<rt>くわ</rt></ruby>えて<ruby>全<rt>ぜん</rt></ruby><ruby>社員<rt>しゃいん</rt></ruby>が<ruby>業務<rt>ぎょうむ</rt></ruby><ruby>内容<rt>ないよう</rt></ruby>に<ruby>関係<rt>かんけい</rt></ruby>なく<ruby>毎日<rt>まいにち</rt></ruby><ruby>出社<rt>しゅっしゃ</rt></ruby>して<ruby>働<rt>はたら</rt></ruby>くべきだと<ruby>主張<rt>しゅちょう</rt></ruby>している',
        ],
        a: 0,
        d: 'Teks A menyoroti efisiensi kerja fokus & hemat waktu komuter (sambil mengakui batas kerja/pribadi kabur); Teks B menyoroti ide tim & bimbingan karyawan baru (sambil menyarankan hybrid).',
      },
    ],
  },
  {
    id: 'r25',
    lv: 'Perbandingan',
    kind: 'Perbandingan Dua Teks (統合理解)',
    title: '語学学習——文法重視か、会話重視か',
    titleRuby: '<ruby>語学<rt>ごがく</rt></ruby><ruby>学習<rt>がくしゅう</rt></ruby>——<ruby>文法<rt>ぶんぽう</rt></ruby><ruby>重視<rt>じゅうし</rt></ruby>か、<ruby>会話<rt>かいわ</rt></ruby><ruby>重視<rt>じゅうし</rt></ruby>か',
    labelA: 'Teks A',
    labelB: 'Teks B',
    paras: [
      '<ruby>大人<rt>おとな</rt></ruby>が<ruby>外国語<rt>がいこくご</rt></ruby>を<ruby>効率<rt>こうりつ</rt></ruby>よく<ruby>身<rt>み</rt></ruby>につけるには、<ruby>最初<rt>さいしょ</rt></ruby>に<ruby>基本<rt>きほん</rt></ruby><ruby>文法<rt>ぶんぽう</rt></ruby>の<ruby>骨組<rt>ほねぐ</rt></ruby>みを<ruby>理解<rt>りかい</rt></ruby>することが<ruby>近道<rt>ちかみち</rt></ruby>だ。ルールが<ruby>分<rt>わ</rt></ruby>かっていれば、<ruby>丸暗記<rt>まるあんき</rt></ruby>に<ruby>頼<rt>たよ</rt></ruby>らずに<ruby>自分<rt>じぶん</rt></ruby>で<ruby>無数<rt>むすう</rt></ruby>の<ruby>文<rt>ぶん</rt></ruby>を<ruby>組<rt>く</rt></ruby>み<ruby>立<rt>た</rt></ruby>てられるようになる。<ruby>会話<rt>かいわ</rt></ruby><ruby>練習<rt>れんしゅう</rt></ruby>も<ruby>大切<rt>たいせつ</rt></ruby>だが、<ruby>土台<rt>どだい</rt></ruby>なしでは<ruby>中級<rt>ちゅうきゅう</rt></ruby><ruby>以上<rt>いじょう</rt></ruby>で<ruby>伸<rt>の</rt></ruby>び<ruby>悩<rt>なや</rt></ruby>みやすい。',
    ],
    parasB: [
      '<ruby>文法書<rt>ぶんぽうしょ</rt></ruby>ばかり<ruby>読<rt>よ</rt></ruby>んでいても、<ruby>実際<rt>じっさい</rt></ruby>に<ruby>口<rt>くち</rt></ruby>から<ruby>言葉<rt>ことば</rt></ruby>が<ruby>出<rt>で</rt></ruby>なければ<ruby>使<rt>つか</rt></ruby>えるようにはならない。<ruby>間違<rt>まちが</rt></ruby>いを<ruby>恐<rt>おそ</rt></ruby>れずに<ruby>早<rt>はや</rt></ruby>い<ruby>段階<rt>だんかい</rt></ruby>から<ruby>話<rt>はな</rt></ruby>し、<ruby>通<rt>つう</rt></ruby>じた<ruby>喜<rt>よろこ</rt></ruby>びや<ruby>通<rt>つう</rt></ruby>じなかった<ruby>悔<rt>くや</rt></ruby>しさを<ruby>経験<rt>けいけん</rt></ruby>してこそ、「もっと<ruby>正確<rt>せいかく</rt></ruby>に<ruby>表現<rt>ひょうげん</rt></ruby>したい」という<ruby>意欲<rt>いよく</rt></ruby>が<ruby>湧<rt>わ</rt></ruby>き、<ruby>結果的<rt>けっかてき</rt></ruby>に<ruby>文法<rt>ぶんぽう</rt></ruby>の<ruby>理解<rt>りかい</rt></ruby>も<ruby>深<rt>ふか</rt></ruby>まる。',
    ],
    qs: [
      {
        type: 'compare',
        q: '<ruby>二<rt>ふた</rt></ruby>つの<ruby>文章<rt>ぶんしょう</rt></ruby>の<ruby>立場<rt>たちば</rt></ruby>について<ruby>正<rt>ただ</rt></ruby>しい<ruby>説明<rt>せつめい</rt></ruby>はどれですか。',
        opts: [
          'AもBも、<ruby>大人<rt>おとな</rt></ruby>が<ruby>効率<rt>こうりつ</rt></ruby>よく<ruby>外国<rt>がいこく</rt></ruby><ruby>語<rt>ご</rt></ruby>を<ruby>学<rt>まな</rt></ruby>ぶには<ruby>例文<rt>れいぶん</rt></ruby>の<ruby>丸<rt>まる</rt></ruby><ruby>暗記<rt>あんき</rt></ruby>が<ruby>最<rt>もっと</rt></ruby>も<ruby>効果<rt>こうか</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>方法<rt>ほうほう</rt></ruby>だと<ruby>一致<rt>いっち</rt></ruby>している',
          'Aは<ruby>文法<rt>ぶんぽう</rt></ruby>を<ruby>先<rt>さき</rt></ruby>にして<ruby>土台<rt>どだい</rt></ruby>を<ruby>作<rt>つく</rt></ruby>るべきとし、Bはまず<ruby>話<rt>はな</rt></ruby>す<ruby>経験<rt>けいけん</rt></ruby>を<ruby>通<rt>つう</rt></ruby>じて<ruby>文法<rt>ぶんぽう</rt></ruby><ruby>理解<rt>りかい</rt></ruby>も<ruby>深<rt>ふか</rt></ruby>まると<ruby>考<rt>かんが</rt></ruby>えている',
          'Aは<ruby>中級<rt>ちゅうきゅう</rt></ruby><ruby>以上<rt>いじょう</rt></ruby>に<ruby>進<rt>すす</rt></ruby>むためにも<ruby>実践<rt>じっせん</rt></ruby><ruby>的<rt>てき</rt></ruby>な<ruby>会話<rt>かいわ</rt></ruby><ruby>練習<rt>れんしゅう</rt></ruby>は<ruby>初期<rt>しょき</rt></ruby><ruby>段階<rt>だんかい</rt></ruby>ではまだ<ruby>不要<rt>ふよう</rt></ruby>だと<ruby>強<rt>つよ</rt></ruby>く<ruby>主張<rt>しゅちょう</rt></ruby>している',
          'Bは<ruby>文法<rt>ぶんぽう</rt></ruby><ruby>書<rt>しょ</rt></ruby>を<ruby>読<rt>よ</rt></ruby>むと<ruby>会話<rt>かいわ</rt></ruby>が<ruby>不自然<rt>ふしぜん</rt></ruby>になるため、<ruby>文法<rt>ぶんぽう</rt></ruby>を<ruby>勉強<rt>べんきょう</rt></ruby>せず<ruby>会話<rt>かいわ</rt></ruby>に<ruby>専念<rt>せんねん</rt></ruby>する<ruby>方<rt>ほう</rt></ruby>がよいとする',
        ],
        a: 1,
        d: 'A menekankan pondasi tata bahasa lebih dulu agar tidak mentok di tingkat menengah; B menekankan berani berbicara dulu agar motivasi dan pemahaman tata bahasa ikut meningkat.',
      },
    ],
  },
  {
    id: 'r26',
    lv: 'Perbandingan',
    kind: 'Perbandingan Dua Teks (統合理解)',
    title: '観光地のオーバーツーリズム対策',
    titleRuby: '<ruby>観光地<rt>かんこうち</rt></ruby>のオーバーツーリズム<ruby>対策<rt>たいさく</rt></ruby>',
    labelA: 'Teks A（入場制限・予約制）',
    labelB: 'Teks B（時間帯・地域の分散）',
    paras: [
      '<ruby>人気<rt>にんき</rt></ruby><ruby>観光地<rt>かんこうち</rt></ruby>の<ruby>混雑<rt>こんざつ</rt></ruby>を<ruby>解消<rt>かいしょう</rt></ruby>するには、1<ruby>日<rt>にち</rt></ruby>あたりの<ruby>入場者数<rt>にゅうじょうしゃすう</rt></ruby>に<ruby>上限<rt>じょうげん</rt></ruby>を<ruby>設<rt>もう</rt></ruby>ける<ruby>事前<rt>じぜん</rt></ruby><ruby>予約制<rt>よやくせい</rt></ruby>が<ruby>最<rt>もっと</rt></ruby>も<ruby>即効性<rt>そっこうせい</rt></ruby>がある。<ruby>歴史的<rt>れきしてき</rt></ruby><ruby>建造物<rt>けんぞうぶつ</rt></ruby>の<ruby>保護<rt>ほご</rt></ruby>や<ruby>地元<rt>じもと</rt></ruby><ruby>住民<rt>じゅうみん</rt></ruby>の<ruby>生活<rt>せいかつ</rt></ruby>を<ruby>守<rt>まも</rt></ruby>るためには、<ruby>一定<rt>いってい</rt></ruby>の<ruby>制限<rt>せいげん</rt></ruby>は<ruby>避<rt>さ</rt></ruby>けられない。',
    ],
    parasB: [
      '<ruby>厳<rt>きび</rt></ruby>しい<ruby>入場<rt>にゅうじょう</rt></ruby><ruby>制限<rt>せいげん</rt></ruby>は<ruby>観光<rt>かんこう</rt></ruby><ruby>収入<rt>しゅうにゅう</rt></ruby>の<ruby>減少<rt>げんしょう</rt></ruby>を<ruby>招<rt>まね</rt></ruby>く<ruby>恐<rt>おそ</rt></ruby>れがある。むしろ<ruby>早朝<rt>そうちょう</rt></ruby>や<ruby>夜間<rt>やかん</rt></ruby>の<ruby>特別<rt>とくべつ</rt></ruby><ruby>公開<rt>こうかい</rt></ruby>を<ruby>企画<rt>きかく</rt></ruby>したり、<ruby>周辺<rt>しゅうへん</rt></ruby>のまだ<ruby>知<rt>し</rt></ruby>られていない<ruby>名所<rt>めいしょ</rt></ruby>へ<ruby>案内<rt>あんない</rt></ruby>したりして、<ruby>人<rt>ひと</rt></ruby>の<ruby>流<rt>なが</rt></ruby>れを<ruby>時間<rt>じかん</rt></ruby>と<ruby>場所<rt>ばしょ</rt></ruby>で<ruby>分散<rt>ぶんさん</rt></ruby>させる<ruby>工夫<rt>くふう</rt></ruby>を<ruby>優先<rt>ゆうせん</rt></ruby>すべきだ。',
    ],
    qs: [
      {
        type: 'compare',
        q: 'Teks BがTeks Aの<ruby>提案<rt>ていあん</rt></ruby>（<ruby>入場<rt>にゅうじょう</rt></ruby><ruby>制限<rt>せいげん</rt></ruby>）に<ruby>対<rt>たい</rt></ruby>して<ruby>懸念<rt>けねん</rt></ruby>していることは<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>歴史<rt>れきし</rt></ruby><ruby>的<rt>てき</rt></ruby><ruby>建造<rt>けんぞう</rt></ruby><ruby>物<rt>ぶつ</rt></ruby>の<ruby>保護<rt>ほご</rt></ruby>に<ruby>効果<rt>こうか</rt></ruby>が<ruby>薄<rt>うす</rt></ruby>いこと',
          '<ruby>予約<rt>よやく</rt></ruby>システムを<ruby>作<rt>つく</rt></ruby>る<ruby>技術<rt>ぎじゅつ</rt></ruby>がないこと',
          '<ruby>観光<rt>かんこう</rt></ruby><ruby>収入<rt>しゅうにゅう</rt></ruby>が<ruby>減<rt>へ</rt></ruby>ってしまうおそれがあること',
          '<ruby>地元<rt>じもと</rt></ruby>の<ruby>住民<rt>じゅうみん</rt></ruby>が<ruby>制限<rt>せいげん</rt></ruby>に<ruby>反対<rt>はんたい</rt></ruby>していること',
        ],
        a: 2,
        d: 'Teks B: <ruby>厳<rt>きび</rt></ruby>しい<ruby>入場<rt>にゅうじょう</rt></ruby><ruby>制限<rt>せいげん</rt></ruby>は<ruby>観光<rt>かんこう</rt></ruby><ruby>収入<rt>しゅうにゅう</rt></ruby>の<ruby>減少<rt>げんしょう</rt></ruby>を<ruby>招<rt>まね</rt></ruby>く<ruby>恐<rt>おそ</rt></ruby>れがある。',
      },
    ],
  },
  {
    id: 'r27',
    lv: 'Perbandingan',
    kind: 'Perbandingan Dua Teks (統合理解)',
    title: '子どもの習い事の選び方',
    titleRuby: '<ruby>子<rt>こ</rt></ruby>どもの<ruby>習<rt>なら</rt></ruby>い<ruby>事<rt>ごと</rt></ruby>の<ruby>選<rt>えら</rt></ruby>び<ruby>方<rt>かた</rt></ruby>',
    labelA: 'Teks A',
    labelB: 'Teks B',
    paras: [
      '<ruby>子<rt>こ</rt></ruby>どもの<ruby>習<rt>なら</rt></ruby>い<ruby>事<rt>ごと</rt></ruby>は、<ruby>親<rt>おや</rt></ruby>が<ruby>将来<rt>しょうらい</rt></ruby>の<ruby>役<rt>やく</rt></ruby>に<ruby>立<rt>た</rt></ruby>つものを<ruby>選<rt>えら</rt></ruby>ぶより、<ruby>本人<rt>ほんにん</rt></ruby>が「やってみたい」と<ruby>興味<rt>きょうみ</rt></ruby>を<ruby>示<rt>しめ</rt></ruby>したものから<ruby>始<rt>はじ</rt></ruby>めるのが<ruby>一番<rt>いちばん</rt></ruby>だ。<ruby>自分<rt>じぶん</rt></ruby>で<ruby>選<rt>えら</rt></ruby>んだ<ruby>活動<rt>かつどう</rt></ruby>であれば、<ruby>難<rt>むずか</rt></ruby>しい<ruby>壁<rt>かべ</rt></ruby>にぶつかっても<ruby>粘<rt>ねば</rt></ruby>り<ruby>強<rt>づよ</rt></ruby>く<ruby>続<rt>つづ</rt></ruby>けやすい。',
    ],
    parasB: [
      '<ruby>子<rt>こ</rt></ruby>どもは<ruby>経験<rt>けいけん</rt></ruby>が<ruby>少<rt>すく</rt></ruby>ないため、<ruby>自分<rt>じぶん</rt></ruby>に<ruby>何<rt>なに</rt></ruby>が<ruby>向<rt>む</rt></ruby>いているか<ruby>最初<rt>さいしょ</rt></ruby>から<ruby>分<rt>わ</rt></ruby>かるわけではない。<ruby>親<rt>おや</rt></ruby>がいくつか<ruby>選択肢<rt>せんたくし</rt></ruby>を<ruby>用意<rt>ようい</rt></ruby>して<ruby>体験<rt>たいけん</rt></ruby>の<ruby>機会<rt>きかい</rt></ruby>を<ruby>作<rt>つく</rt></ruby>り、その<ruby>中<rt>なか</rt></ruby>で<ruby>目<rt>め</rt></ruby>が<ruby>輝<rt>かがや</rt></ruby>いたものを<ruby>一緒<rt>いっしょ</rt></ruby>に<ruby>選<rt>えら</rt></ruby>ぶのが<ruby>理想的<rt>りそうてき</rt></ruby>だと<ruby>思<rt>おも</rt></ruby>う。',
    ],
    qs: [
      {
        type: 'compare',
        q: 'Teks AとTeks Bの<ruby>共通<rt>きょうつう</rt></ruby><ruby>点<rt>てん</rt></ruby>は<ruby>何<rt>なん</rt></ruby>ですか。',
        opts: [
          '<ruby>体験<rt>たいけん</rt></ruby>レッスンには<ruby>参加<rt>さんか</rt></ruby>せず<ruby>早<rt>はや</rt></ruby>めに<ruby>入会<rt>にゅうかい</rt></ruby>する<ruby>方<rt>ほう</rt></ruby>がよい',
          '<ruby>一<rt>ひと</rt></ruby>つの<ruby>習<rt>なら</rt></ruby>い<ruby>事<rt>ごと</rt></ruby>を<ruby>最低<rt>さいてい</rt></ruby>でも5<ruby>年間<rt>ねんかん</rt></ruby>は<ruby>続<rt>つづ</rt></ruby>ける<ruby>方<rt>ほう</rt></ruby>がよい',
          '<ruby>親<rt>おや</rt></ruby>が<ruby>将来<rt>しょうらい</rt></ruby>の<ruby>就職<rt>しゅうしょく</rt></ruby>に<ruby>有利<rt>ゆうり</rt></ruby>な<ruby>習<rt>なら</rt></ruby>い<ruby>事<rt>ごと</rt></ruby>を<ruby>優先<rt>ゆうせん</rt></ruby>して<ruby>決<rt>き</rt></ruby>める',
          '<ruby>最終<rt>さいしゅう</rt></ruby><ruby>的<rt>てき</rt></ruby>には<ruby>子<rt>こ</rt></ruby>ども<ruby>自身<rt>じしん</rt></ruby>の<ruby>興味<rt>きょうみ</rt></ruby>や<ruby>楽<rt>たの</rt></ruby>しさを<ruby>大切<rt>たいせつ</rt></ruby>にしている',
        ],
        a: 3,
        d: 'Meskipun A menekankan inisiatif awal anak dan B menyarankan orang tua memberi beberapa pilihan uji coba, keduanya sama-sama menempatkan minat/antusiasme anak sebagai penentu utama.',
      },
    ],
  },

  // ===== PENCARIAN INFORMASI (情報検索, 5 paket dengan tabel jadwal / pengumuman) =====
  {
    id: 'r28',
    lv: 'Informasi',
    kind: 'Pencarian Informasi (情報検索)',
    title: 'さくら市民スポーツセンター 講座案内',
    titleRuby: 'さくら<ruby>市民<rt>しみん</rt></ruby>スポーツセンター <ruby>講座<rt>こうざ</rt></ruby><ruby>案内<rt>あんない</rt></ruby>',
    paras: [
      '<ruby>下<rt>した</rt></ruby>の<ruby>表<rt>ひょう</rt></ruby>は<ruby>来月<rt>らいげつ</rt></ruby><ruby>開講<rt>かいこう</rt></ruby>のスポーツ<ruby>講座<rt>こうざ</rt></ruby><ruby>一覧<rt>いちらん</rt></ruby>です。<ruby>市民<rt>しみん</rt></ruby>（<ruby>市内<rt>しない</rt></ruby><ruby>在住<rt>ざいじゅう</rt></ruby>・<ruby>在勤<rt>ざいきん</rt></ruby>）は<ruby>受講料<rt>じゅこうりょう</rt></ruby>が1,000<ruby>円<rt>えん</rt></ruby><ruby>割引<rt>わりびき</rt></ruby>になります。<ruby>申込<rt>もうしこみ</rt></ruby><ruby>締切<rt>しめきり</rt></ruby>は<ruby>今月<rt>こんげつ</rt></ruby><ruby>20日<rt>はつか</rt></ruby>（<ruby>窓口<rt>まどぐち</rt></ruby>またはWeb）。<ruby>用具<rt>ようぐ</rt></ruby>の<ruby>貸出<rt>かしだし</rt></ruby>は1<ruby>回<rt>かい</rt></ruby>300<ruby>円<rt>えん</rt></ruby>です。',
    ],
    infoTable: {
      headers: ['<ruby>講座<rt>こうざ</rt></ruby><ruby>名<rt>めい</rt></ruby>', '<ruby>曜日<rt>ようび</rt></ruby>・<ruby>時間<rt>じかん</rt></ruby>', '<ruby>対象<rt>たいしょう</rt></ruby>', '<ruby>料金<rt>りょうきん</rt></ruby>（<ruby>全<rt>ぜん</rt></ruby>8<ruby>回<rt>かい</rt></ruby>）', '<ruby>定員<rt>ていいん</rt></ruby>'],
      rows: [
        ['① <ruby>朝<rt>あさ</rt></ruby>ヨガ<ruby>入門<rt>にゅうもん</rt></ruby>', '<ruby>火<rt>か</rt></ruby>・<ruby>木<rt>もく</rt></ruby> 9:30〜10:30', '<ruby>初心者<rt>しょしんしゃ</rt></ruby><ruby>歓迎<rt>かんげい</rt></ruby>', '6,000<ruby>円<rt>えん</rt></ruby>', '20<ruby>名<rt>めい</rt></ruby>'],
        ['② <ruby>夜間<rt>やかん</rt></ruby>バドミントン', '<ruby>水<rt>すい</rt></ruby> 19:00〜20:30', '<ruby>経験<rt>けいけん</rt></ruby><ruby>者<rt>しゃ</rt></ruby>のみ', '7,200<ruby>円<rt>えん</rt></ruby>', '16<ruby>名<rt>めい</rt></ruby>'],
        ['③ <ruby>週末<rt>しゅうまつ</rt></ruby><ruby>水泳<rt>すいえい</rt></ruby><ruby>教室<rt>きょうしつ</rt></ruby>', '<ruby>土<rt>ど</rt></ruby> 14:00〜15:30', '<ruby>初心者<rt>しょしんしゃ</rt></ruby><ruby>歓迎<rt>かんげい</rt></ruby>', '8,000<ruby>円<rt>えん</rt></ruby>', '15<ruby>名<rt>めい</rt></ruby>'],
        ['④ <ruby>仕事<rt>しごと</rt></ruby><ruby>帰<rt>がえ</rt></ruby>りピラティス', '<ruby>金<rt>きん</rt></ruby> 19:30〜20:30', '<ruby>初心者<rt>しょしんしゃ</rt></ruby><ruby>歓迎<rt>かんげい</rt></ruby>', '6,500<ruby>円<rt>えん</rt></ruby>', '18<ruby>名<rt>めい</rt></ruby>'],
      ],
    },
    qs: [
      {
        type: 'info',
        q: '<ruby>市内<rt>しない</rt></ruby>の<ruby>会社<rt>かいしゃ</rt></ruby>で<ruby>働<rt>はたら</rt></ruby>くAさん（<ruby>運動<rt>うんどう</rt></ruby><ruby>初心者<rt>しょしんしゃ</rt></ruby>、<ruby>平日<rt>へいじつ</rt></ruby><ruby>昼<rt>ひる</rt></ruby>は<ruby>仕事<rt>しごと</rt></ruby>、<ruby>金曜<rt>きんよう</rt></ruby><ruby>夜<rt>よる</rt></ruby>は<ruby>空<rt>あ</rt></ruby>いている）が<ruby>申<rt>もう</rt></ruby>し<ruby>込<rt>こ</rt></ruby>める<ruby>講座<rt>こうざ</rt></ruby>と、<ruby>割引<rt>わりびき</rt></ruby><ruby>後<rt>ご</rt></ruby>の<ruby>料金<rt>りょうきん</rt></ruby>はどれですか。',
        opts: [
          '④ <ruby>仕事<rt>しごと</rt></ruby><ruby>帰<rt>がえ</rt></ruby>りピラティス・5,500<ruby>円<rt>えん</rt></ruby>',
          '④ <ruby>仕事<rt>しごと</rt></ruby><ruby>帰<rt>がえ</rt></ruby>りピラティス・6,500<ruby>円<rt>えん</rt></ruby>',
          '① <ruby>朝<rt>あさ</rt></ruby>ヨガ<ruby>入門<rt>にゅうもん</rt></ruby>コース・5,000<ruby>円<rt>えん</rt></ruby>',
          '② <ruby>夜間<rt>やかん</rt></ruby>バドミントン・6,200<ruby>円<rt>えん</rt></ruby>',
        ],
        a: 0,
        d: 'A adalah pemula (② khusus berpengalaman), sibuk siang hari kerja (① tidak bisa), bebas Jumat malam → ④ (6,500<ruby>円<rt>えん</rt></ruby>). Karena bekerja di dalam kota (<ruby>市内<rt>しない</rt></ruby><ruby>在勤<rt>ざいきん</rt></ruby>), mendapat diskon 1,000<ruby>円<rt>えん</rt></ruby> → 5,500<ruby>円<rt>えん</rt></ruby>.',
      },
      {
        type: 'info',
        q: '<ruby>市外<rt>しがい</rt></ruby>に<ruby>住<rt>す</rt></ruby>み<ruby>市外<rt>しがい</rt></ruby>で<ruby>働<rt>はたら</rt></ruby>くBさんが「③ <ruby>週末<rt>しゅうまつ</rt></ruby><ruby>水泳<rt>すいえい</rt></ruby><ruby>教室<rt>きょうしつ</rt></ruby>」に<ruby>申<rt>もう</rt></ruby>し<ruby>込<rt>こ</rt></ruby>む<ruby>場合<rt>ばあい</rt></ruby>、<ruby>受講<rt>じゅこう</rt></ruby><ruby>料<rt>りょう</rt></ruby>はいくらですか。',
        opts: ['7,000<ruby>円<rt>えん</rt></ruby>', '8,000<ruby>円<rt>えん</rt></ruby>', '8,300<ruby>円<rt>えん</rt></ruby>', '6,000<ruby>円<rt>えん</rt></ruby>'],
        a: 1,
        d: 'B tidak tinggal maupun bekerja di dalam kota sehingga tidak mendapat diskon warga kota → harga normal 8,000<ruby>円<rt>えん</rt></ruby>.',
      },
    ],
  },
  {
    id: 'r29',
    lv: 'Informasi',
    kind: 'Pencarian Informasi (情報検索)',
    title: '国際交流センター 日本語ボランティア研修',
    titleRuby: '<ruby>国際<rt>こくさい</rt></ruby><ruby>交流<rt>こうりゅう</rt></ruby>センター <ruby>日本語<rt>にほんご</rt></ruby>ボランティア<ruby>研修<rt>けんしゅう</rt></ruby>',
    paras: [
      '<ruby>全<rt>ぜん</rt></ruby>コース<ruby>事前<rt>じぜん</rt></ruby><ruby>申込制<rt>もうしこみせい</rt></ruby>です。<ruby>修了証<rt>しゅうりょうしょう</rt></ruby>を<ruby>得<rt>え</rt></ruby>るには80%<ruby>以上<rt>いじょう</rt></ruby>の<ruby>出席<rt>しゅっせき</rt></ruby>が<ruby>必要<rt>ひつよう</rt></ruby>です。<ruby>大学生<rt>だいがくせい</rt></ruby>は<ruby>教材費<rt>きょうざいひ</rt></ruby>（1,500<ruby>円<rt>えん</rt></ruby>）のみで<ruby>受講料<rt>じゅこうりょう</rt></ruby>は<ruby>無料<rt>むりょう</rt></ruby>となります。',
    ],
    infoTable: {
      headers: ['コース', '<ruby>日程<rt>にってい</rt></ruby>', '<ruby>形式<rt>けいしき</rt></ruby>', '<ruby>受講<rt>じゅこう</rt></ruby><ruby>料<rt>りょう</rt></ruby>（<ruby>教材<rt>きょうざい</rt></ruby><ruby>費<rt>ひ</rt></ruby><ruby>別<rt>べつ</rt></ruby>）', '<ruby>条件<rt>じょうけん</rt></ruby>'],
      rows: [
        ['A：<ruby>基礎<rt>きそ</rt></ruby>コース', '5/10〜6/7（<ruby>毎週<rt>まいしゅう</rt></ruby><ruby>土<rt>ど</rt></ruby>）', '<ruby>対面<rt>たいめん</rt></ruby>のみ', '3,000<ruby>円<rt>えん</rt></ruby>', '<ruby>条件<rt>じょうけん</rt></ruby>なし'],
        ['B：オンライン<ruby>実践<rt>じっせん</rt></ruby>', '5/14〜6/11（<ruby>毎週<rt>まいしゅう</rt></ruby><ruby>水<rt>すい</rt></ruby><ruby>夜<rt>よる</rt></ruby>）', 'Zoom', '3,500<ruby>円<rt>えん</rt></ruby>', 'PC<ruby>必須<rt>ひっす</rt></ruby>'],
        ['C：<ruby>子<rt>こ</rt></ruby>ども<ruby>支援<rt>しえん</rt></ruby>', '6/1〜6/22（<ruby>毎週<rt>まいしゅう</rt></ruby><ruby>日<rt>にち</rt></ruby>）', '<ruby>対面<rt>たいめん</rt></ruby>のみ', '2,500<ruby>円<rt>えん</rt></ruby>', '<ruby>基礎<rt>きそ</rt></ruby><ruby>修了<rt>しゅうりょう</rt></ruby><ruby>者<rt>しゃ</rt></ruby>'],
        ['D：<ruby>短期<rt>たんき</rt></ruby><ruby>集中<rt>しゅうちゅう</rt></ruby>', '5/3〜5/5（<ruby>3日間<rt>みっかかん</rt></ruby>）', 'ハイブリッド', '4,000<ruby>円<rt>えん</rt></ruby>', '<ruby>条件<rt>じょうけん</rt></ruby>なし'],
      ],
    },
    qs: [
      {
        type: 'info',
        q: '<ruby>大学生<rt>だいがくせい</rt></ruby>の<ruby>田中<rt>たなか</rt></ruby>さん（<ruby>初<rt>はじ</rt></ruby>めて<ruby>参加<rt>さんか</rt></ruby>、<ruby>土日<rt>どにち</rt></ruby>はアルバイトで<ruby>忙<rt>いそが</rt></ruby>しい、パソコンを<ruby>持<rt>も</rt></ruby>っている）が<ruby>最<rt>もっと</rt></ruby>も<ruby>参加<rt>さんか</rt></ruby>しやすいコースと<ruby>合計<rt>ごうけい</rt></ruby><ruby>費用<rt>ひよう</rt></ruby>はどれですか。',
        opts: [
          'C：<ruby>子<rt>こ</rt></ruby>ども<ruby>支援<rt>しえん</rt></ruby>・1,500<ruby>円<rt>えん</rt></ruby>',
          'A：<ruby>基礎<rt>きそ</rt></ruby>コース・1,500<ruby>円<rt>えん</rt></ruby>',
          'B：オンライン<ruby>実践<rt>じっせん</rt></ruby>・1,500<ruby>円<rt>えん</rt></ruby>',
          'B：オンライン<ruby>実践<rt>じっせん</rt></ruby>・5,000<ruby>円<rt>えん</rt></ruby>',
        ],
        a: 2,
        d: 'Tanaka sibuk Sabtu-Minggu (A, C, D terhalang akhir pekan) dan punya PC → B (Rabu malam via Zoom). Sebagai mahasiswa, biaya kursus gratis, hanya bayar materi 1,500<ruby>円<rt>えん</rt></ruby>.',
      },
    ],
  },
  {
    id: 'r30',
    lv: 'Informasi',
    kind: 'Pencarian Informasi (情報検索)',
    title: '高速バス「みどり号」時刻・運賃案内',
    titleRuby: '<ruby>高速<rt>こうそく</rt></ruby>バス「みどり<ruby>号<rt>ごう</rt></ruby>」<ruby>時刻<rt>じこく</rt></ruby>・<ruby>運賃<rt>うんちん</rt></ruby><ruby>案内<rt>あんない</rt></ruby>',
    paras: [
      '<ruby>出発<rt>しゅっぱつ</rt></ruby><ruby>5日前<rt>いつかまえ</rt></ruby>までにWeb<ruby>予約<rt>よやく</rt></ruby>すると「<ruby>早割<rt>はやわり</rt></ruby>」で20%<ruby>割引<rt>わりびき</rt></ruby>になります。<ruby>往復<rt>おうふく</rt></ruby><ruby>乗車券<rt>じょうしゃけん</rt></ruby>（10%<ruby>引<rt>び</rt></ruby>き）との<ruby>併用<rt>へいよう</rt></ruby>はできません。<ruby>大型<rt>おおがた</rt></ruby>スーツケースは<ruby>1人<rt>ひとり</rt></ruby>1<ruby>個<rt>こ</rt></ruby>まで<ruby>無料<rt>むりょう</rt></ruby>でトランクに<ruby>預<rt>あず</rt></ruby>けられます。',
    ],
    infoTable: {
      headers: ['<ruby>便<rt>びん</rt></ruby><ruby>名<rt>めい</rt></ruby>', '<ruby>東京<rt>とうきょう</rt></ruby><ruby>駅<rt>えき</rt></ruby><ruby>発<rt>はつ</rt></ruby>', '<ruby>松本<rt>まつもと</rt></ruby><ruby>駅<rt>えき</rt></ruby><ruby>着<rt>ちゃく</rt></ruby>', '<ruby>通常<rt>つうじょう</rt></ruby><ruby>運賃<rt>うんちん</rt></ruby>', '<ruby>備考<rt>びこう</rt></ruby>'],
      rows: [
        ['101<ruby>便<rt>びん</rt></ruby>', '07:30', '10:50', '4,000<ruby>円<rt>えん</rt></ruby>', '<ruby>毎日<rt>まいにち</rt></ruby><ruby>運行<rt>うんこう</rt></ruby>・Wi-Fiあり'],
        ['103<ruby>便<rt>びん</rt></ruby>', '09:30', '12:50', '4,000<ruby>円<rt>えん</rt></ruby>', '<ruby>土日<rt>どにち</rt></ruby><ruby>祝<rt>しゅく</rt></ruby>のみ<ruby>運行<rt>うんこう</rt></ruby>'],
        ['105<ruby>便<rt>びん</rt></ruby>', '13:00', '16:20', '3,500<ruby>円<rt>えん</rt></ruby>', '<ruby>平日<rt>へいじつ</rt></ruby>のみ<ruby>運行<rt>うんこう</rt></ruby>'],
        ['107<ruby>便<rt>びん</rt></ruby>', '18:30', '21:50', '4,500<ruby>円<rt>えん</rt></ruby>', '<ruby>毎日<rt>まいにち</rt></ruby><ruby>運行<rt>うんこう</rt></ruby>・3<ruby>列<rt>れつ</rt></ruby>シート'],
      ],
    },
    qs: [
      {
        type: 'info',
        q: '<ruby>金曜日<rt>きんようび</rt></ruby>の<ruby>午前<rt>ごぜん</rt></ruby>11<ruby>時<rt>じ</rt></ruby>までに<ruby>松本<rt>まつもと</rt></ruby><ruby>駅<rt>えき</rt></ruby>に<ruby>着<rt>つ</rt></ruby>きたい<ruby>佐藤<rt>さとう</rt></ruby>さんが、<ruby>出発<rt>しゅっぱつ</rt></ruby>1<ruby>週間<rt>しゅうかん</rt></ruby><ruby>前<rt>まえ</rt></ruby>にWebで<ruby>片道<rt>かたみち</rt></ruby><ruby>予約<rt>よやく</rt></ruby>すると、どの<ruby>便<rt>びん</rt></ruby>でいくらになりますか。',
        opts: [
          '101<ruby>便<rt>びん</rt></ruby>・4,000<ruby>円<rt>えん</rt></ruby>',
          '103<ruby>便<rt>びん</rt></ruby>・3,200<ruby>円<rt>えん</rt></ruby>',
          '105<ruby>便<rt>びん</rt></ruby>・2,800<ruby>円<rt>えん</rt></ruby>',
          '101<ruby>便<rt>びん</rt></ruby>・3,200<ruby>円<rt>えん</rt></ruby>',
        ],
        a: 3,
        d: 'Harus tiba sebelum 11:00 hari Jumat → hanya 101<ruby>便<rt>びん</rt></ruby> (tiba 10:50, beroperasi setiap hari). Pesan Web 1 minggu sebelumnya → diskon <ruby>早<rt>はや</rt></ruby><ruby>割<rt>わり</rt></ruby> 20% dari 4,000<ruby>円<rt>えん</rt></ruby> = 3,200<ruby>円<rt>えん</rt></ruby>.',
      },
    ],
  },
  {
    id: 'r31',
    lv: 'Informasi',
    kind: 'Pencarian Informasi (情報検索)',
    title: '美術館「近代の風景画展」利用案内',
    titleRuby: '<ruby>美術館<rt>びじゅつかん</rt></ruby>「<ruby>近代<rt>きんだい</rt></ruby>の<ruby>風景画展<rt>ふうけいがてん</rt></ruby>」<ruby>利用<rt>りよう</rt></ruby><ruby>案内<rt>あんない</rt></ruby>',
    paras: [
      '<ruby>休館日<rt>きゅうかんび</rt></ruby>：<ruby>毎週<rt>まいしゅう</rt></ruby><ruby>月曜日<rt>げつようび</rt></ruby>（<ruby>祝日<rt>しゅくじつ</rt></ruby>の<ruby>場合<rt>ばあい</rt></ruby>は<ruby>開館<rt>かいかん</rt></ruby>し、<ruby>翌火曜日<rt>よくかようび</rt></ruby>が<ruby>休館<rt>きゅうかん</rt></ruby>）。<ruby>最終<rt>さいしゅう</rt></ruby><ruby>入館<rt>にゅうかん</rt></ruby>は<ruby>閉館<rt>へいかん</rt></ruby>30<ruby>分前<rt>ぷんまえ</rt></ruby>まで。<ruby>音声<rt>おんせい</rt></ruby>ガイド（600<ruby>円<rt>えん</rt></ruby>）は<ruby>当日<rt>とうじつ</rt></ruby><ruby>受付<rt>うけつけ</rt></ruby>にて<ruby>貸出<rt>かしだ</rt></ruby>します。',
    ],
    infoTable: {
      headers: ['<ruby>区分<rt>くぶん</rt></ruby>', '<ruby>当日<rt>とうじつ</rt></ruby><ruby>券<rt>けん</rt></ruby>', '<ruby>前売<rt>まえうり</rt></ruby><ruby>券<rt>けん</rt></ruby>', '<ruby>開館<rt>かいかん</rt></ruby><ruby>時間<rt>じかん</rt></ruby>'],
      rows: [
        ['<ruby>一般<rt>いっぱん</rt></ruby>', '1,800<ruby>円<rt>えん</rt></ruby>', '1,500<ruby>円<rt>えん</rt></ruby>', '<ruby>火<rt>か</rt></ruby>〜<ruby>木<rt>もく</rt></ruby>・<ruby>日<rt>にち</rt></ruby> 10:00〜18:00'],
        ['<ruby>大学生<rt>だいがくせい</rt></ruby>', '1,200<ruby>円<rt>えん</rt></ruby>', '1,000<ruby>円<rt>えん</rt></ruby>', '<ruby>金<rt>きん</rt></ruby>・<ruby>土<rt>ど</rt></ruby> 10:00〜20:00（<ruby>夜間<rt>やかん</rt></ruby><ruby>開館<rt>かいかん</rt></ruby>）'],
        ['<ruby>高校生<rt>こうこうせい</rt></ruby><ruby>以下<rt>いか</rt></ruby>', '<ruby>無料<rt>むりょう</rt></ruby>', '<ruby>無料<rt>むりょう</rt></ruby>', '※<ruby>最終<rt>さいしゅう</rt></ruby><ruby>入館<rt>にゅうかん</rt></ruby>は<ruby>閉館<rt>へいかん</rt></ruby>30<ruby>分<rt>ぷん</rt></ruby><ruby>前<rt>まえ</rt></ruby>'],
      ],
    },
    qs: [
      {
        type: 'info',
        q: '<ruby>金曜日<rt>きんようび</rt></ruby>の19:15に<ruby>美術館<rt>びじゅつかん</rt></ruby>へ<ruby>到着<rt>とうちゃく</rt></ruby>する<ruby>予定<rt>よてい</rt></ruby>の<ruby>会社<rt>かいしゃ</rt></ruby><ruby>員<rt>いん</rt></ruby>（<ruby>前売<rt>まえうり</rt></ruby><ruby>券<rt>けん</rt></ruby>を<ruby>購入<rt>こうにゅう</rt></ruby><ruby>済<rt>ず</rt></ruby>み）について、<ruby>正<rt>ただ</rt></ruby>しいのはどれですか。',
        opts: [
          '19:30が<ruby>最終<rt>さいしゅう</rt></ruby><ruby>入館<rt>にゅうかん</rt></ruby>なので<ruby>入館<rt>にゅうかん</rt></ruby>でき、チケット<ruby>代<rt>だい</rt></ruby>は1,500<ruby>円<rt>えん</rt></ruby>である',
          '<ruby>金<rt>きん</rt></ruby>・<ruby>土曜日<rt>どようび</rt></ruby>の<ruby>夜間<rt>やかん</rt></ruby><ruby>開館<rt>かいかん</rt></ruby>は<ruby>学生<rt>がくせい</rt></ruby><ruby>割引<rt>わりびき</rt></ruby>が<ruby>適用<rt>てきよう</rt></ruby>される<ruby>大学生<rt>だいがくせい</rt></ruby>が<ruby>対象<rt>たいしょう</rt></ruby>である',
          '<ruby>前売<rt>まえうり</rt></ruby><ruby>券<rt>けん</rt></ruby>を<ruby>事前<rt>じぜん</rt></ruby>に<ruby>購入<rt>こうにゅう</rt></ruby>していれば<ruby>音声<rt>おんせい</rt></ruby>ガイドを<ruby>無料<rt>むりょう</rt></ruby>で<ruby>借<rt>か</rt></ruby>りることができる',
          '<ruby>金曜日<rt>きんようび</rt></ruby>は18:00<ruby>閉館<rt>へいかん</rt></ruby>のため<ruby>最終<rt>さいしゅう</rt></ruby><ruby>入館<rt>にゅうかん</rt></ruby><ruby>時刻<rt>じこく</rt></ruby>を<ruby>過<rt>す</rt></ruby>ぎており<ruby>入場<rt>にゅうじょう</rt></ruby><ruby>不可<rt>ふか</rt></ruby>だ',
        ],
        a: 0,
        d: 'Hari Jumat buka sampai 20:00 sehingga batas masuk terakhir adalah 19:30. Tiba 19:15 masih bisa masuk, dan harga tiket pra-jual (<ruby>前売<rt>まえうり</rt></ruby><ruby>券<rt>けん</rt></ruby>) kategori Umum adalah 1,500<ruby>円<rt>えん</rt></ruby>.',
      },
    ],
  },
  {
    id: 'r32',
    lv: 'Informasi',
    kind: 'Pencarian Informasi (情報検索)',
    title: 'シェアオフィス「WORK HUB」料金プラン',
    titleRuby: 'シェアオフィス「WORK HUB」<ruby>料金<rt>りょうきん</rt></ruby>プラン',
    paras: [
      '<ruby>全<rt>ぜん</rt></ruby>プラン<ruby>高速<rt>こうそく</rt></ruby>Wi-Fi・フリードリンク<ruby>付<rt>つ</rt></ruby>き。<ruby>初回<rt>しょかい</rt></ruby>のみ<ruby>登録料<rt>とうろくりょう</rt></ruby>3,000<ruby>円<rt>えん</rt></ruby>がかかりますが、<ruby>今月<rt>こんげつ</rt></ruby><ruby>末<rt>まつ</rt></ruby>までの<ruby>契約<rt>けいやく</rt></ruby>で<ruby>登録料<rt>とうろくりょう</rt></ruby>が<ruby>無料<rt>むりょう</rt></ruby>になります。<ruby>会議室<rt>かいぎしつ</rt></ruby>の<ruby>追加<rt>ついか</rt></ruby><ruby>利用<rt>りよう</rt></ruby>は1<ruby>時間<rt>じかん</rt></ruby>1,000<ruby>円<rt>えん</rt></ruby>です。',
    ],
    infoTable: {
      headers: ['プラン<ruby>名<rt>めい</rt></ruby>', '<ruby>利用<rt>りよう</rt></ruby><ruby>可能<rt>かのう</rt></ruby><ruby>時間<rt>じかん</rt></ruby>', '<ruby>月額<rt>げつがく</rt></ruby><ruby>料金<rt>りょうきん</rt></ruby>', '<ruby>会議<rt>かいぎ</rt></ruby><ruby>室<rt>しつ</rt></ruby><ruby>無料<rt>むりょう</rt></ruby><ruby>枠<rt>わく</rt></ruby>', '<ruby>専用<rt>せんよう</rt></ruby>ロッカー'],
      rows: [
        ['ナイト＆ホリデー', '<ruby>平日<rt>へいじつ</rt></ruby>18〜22<ruby>時<rt>じ</rt></ruby>・<ruby>土日<rt>どにち</rt></ruby><ruby>祝<rt>しゅく</rt></ruby>', '9,800<ruby>円<rt>えん</rt></ruby>', 'なし', '<ruby>別<rt>べつ</rt></ruby><ruby>料金<rt>りょうきん</rt></ruby>'],
        ['デイタイム', '<ruby>平日<rt>へいじつ</rt></ruby> 9〜18<ruby>時<rt>じ</rt></ruby>', '14,800<ruby>円<rt>えん</rt></ruby>', '<ruby>月<rt>つき</rt></ruby>2<ruby>時間<rt>じかん</rt></ruby>まで', '<ruby>別<rt>べつ</rt></ruby><ruby>料金<rt>りょうきん</rt></ruby>'],
        ['フルタイム', '<ruby>毎日<rt>まいにち</rt></ruby> 7〜23<ruby>時<rt>じ</rt></ruby>', '22,000<ruby>円<rt>えん</rt></ruby>', '<ruby>月<rt>つき</rt></ruby>5<ruby>時間<rt>じかん</rt></ruby>まで', '<ruby>込<rt>こ</rt></ruby>み'],
        ['ドロップイン', '<ruby>営業<rt>えいぎょう</rt></ruby><ruby>時間<rt>じかん</rt></ruby><ruby>内<rt>ない</rt></ruby>（<ruby>都度<rt>つど</rt></ruby>）', '1<ruby>日<rt>にち</rt></ruby> 2,200<ruby>円<rt>えん</rt></ruby>', 'なし', 'なし'],
      ],
    },
    qs: [
      {
        type: 'info',
        q: '<ruby>平日<rt>へいじつ</rt></ruby>の<ruby>昼間<rt>ひるま</rt></ruby>に<ruby>週<rt>しゅう</rt></ruby><ruby>4日<rt>よっか</rt></ruby><ruby>利用<rt>りよう</rt></ruby>し、<ruby>月<rt>つき</rt></ruby>に2<ruby>時間<rt>じかん</rt></ruby>だけ<ruby>会議<rt>かいぎ</rt></ruby><ruby>室<rt>しつ</rt></ruby>を<ruby>使<rt>つか</rt></ruby>いたい（ロッカー<ruby>不要<rt>ふよう</rt></ruby>）<ruby>場合<rt>ばあい</rt></ruby>、<ruby>最<rt>もっと</rt></ruby>も<ruby>費用<rt>ひよう</rt></ruby>を<ruby>抑<rt>おさ</rt></ruby>えられるプランはどれですか。',
        opts: [
          'ナイト＆ホリデー（<ruby>月額<rt>げつがく</rt></ruby>9,800<ruby>円<rt>えん</rt></ruby>）',
          'デイタイム（<ruby>月額<rt>げつがく</rt></ruby>14,800<ruby>円<rt>えん</rt></ruby>）',
          'フルタイム（<ruby>月額<rt>げつがく</rt></ruby>22,000<ruby>円<rt>えん</rt></ruby>）',
          'ドロップイン（<ruby>月<rt>つき</rt></ruby>16<ruby>日<rt>にち</rt></ruby>×2,200<ruby>円<rt>えん</rt></ruby>）',
        ],
        a: 1,
        d: 'Dipakai siang hari kerja 4x/minggu (~16 hari/bulan) + ruang rapat 2 jam/bulan: Drop-in butuh 35,200<ruby>円<rt>えん</rt></ruby> + 2,000<ruby>円<rt>えん</rt></ruby>, Full-time 22,000<ruby>円<rt>えん</rt></ruby>, sedangkan デイタイム hanya 14,800<ruby>円<rt>えん</rt></ruby> (sudah termasuk 2 jam ruang rapat gratis).',
      },
    ],
  },
];

export const DOKKAI_PASSAGES: DokkaiPassage[] = [...ORIGINAL_DOKKAI, ...EXTRA_DOKKAI];
