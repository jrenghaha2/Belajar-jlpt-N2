import type {GrammarKontrasGroup} from '../types';

/**
 * 8 additional JLPT N2 Grammar Kontras groups (g7..g14), bringing total to 14 groups.
 */
export const EXTRA_KONTRAS_GROUPS: GrammarKontrasGroup[] = [
  {
    id: 'g7',
    title: 'わりに vs にしては vs くせに',
    desc: 'Tiga pola "meskipun / untuk ukuran" yang sering jadi jebakan sambungan dan nuansa di JLPT N2.',
    items: [
      ['〜わりに', 'Perbandingan rasio/standar (bisa いA, なA, V, Nの).', 'この<ruby>店<rt>みせ</rt></ruby>は<ruby>安<rt>やす</rt></ruby>いわりに<ruby>美味<rt>おい</rt></ruby>しい。'],
      ['〜にしては', 'Kontras dari standar kategori/fakta (hanya N / V普通形, TIDAK bisa いA langsung).', '<ruby>子供<rt>こども</rt></ruby>にしては<ruby>落<rt>お</rt></ruby>ち<ruby>着<rt>つ</rt></ruby>いている。'],
      ['〜くせに', 'Nada menyindir/kesal khusus kepada perilaku orang.', '<ruby>知<rt>し</rt></ruby>っているくせに<ruby>教<rt>おし</rt></ruby>えてくれない。'],
    ],
    quiz: [
      {
        q: 'このアパートは<ruby>駅<rt>えき</rt></ruby>に<ruby>近<rt>ちか</rt></ruby>い____、<ruby>家賃<rt>やちん</rt></ruby>が<ruby>安<rt>やす</rt></ruby>くて<ruby>助<rt>たす</rt></ruby>かる。',
        opts: ['わりに', 'にしては', 'くせに', 'だけに'],
        a: 0,
        d: 'Di depan ada kata sifat-i (<ruby>近<rt>ちか</rt></ruby>い) → hanya 〜わりに yang cocok (〜にしては tidak menyambung langsung ke いA).',
      },
      {
        q: '<ruby>彼<rt>かれ</rt></ruby>はまだ<ruby>小学生<rt>しょうがくせい</rt></ruby>____、<ruby>大人<rt>おとな</rt></ruby>びた<ruby>話<rt>はな</rt></ruby>し<ruby>方<rt>かた</rt></ruby>をする。',
        opts: ['わりに', 'にしては', 'くせに', 'ばかりに'],
        a: 1,
        d: 'Di depan ada kategori/status langsung (<ruby>小学生<rt>しょうがくせい</rt></ruby>) tanpa の → 〜にしては ("untuk ukuran anak SD").',
      },
      {
        q: '<ruby>自分<rt>じぶん</rt></ruby>で<ruby>約束<rt>やくそく</rt></ruby>した____、ちっとも<ruby>守<rt>まも</rt></ruby>らない。',
        opts: ['わりに', 'にしては', 'くせに', 'だけあって'],
        a: 2,
        d: 'Kritik/kekesalan terhadap sikap orang yang tidak menepati janjinya sendiri → 〜くせに.',
      },
    ],
  },
  {
    id: 'g8',
    title: 'かねる vs がたい vs づらい',
    desc: 'Membedakan "sulit melakukan" dalam konteks bisnis sopan, psikologis berat, dan ketidaknyamanan praktis.',
    items: [
      ['〜かねる', 'Penolakan sangat sopan dalam bisnis / tidak sanggup secara posisi.', '<ruby>私<rt>わたし</rt></ruby>の<ruby>一存<rt>いちぞん</rt></ruby>では<ruby>決<rt>き</rt></ruby>めかねます。'],
      ['〜がたい', 'Sangat sulit secara batin/objektif (dipakai dg 信じる, 許す, 理解する).', '<ruby>彼<rt>かれ</rt></ruby>の<ruby>裏切<rt>うらぎ</rt></ruby>りは<ruby>許<rt>ゆる</rt></ruby>しがたい。'],
      ['〜づらい', 'Tidak nyaman / canggung secara fisik atau sosial.', 'このペンは<ruby>細<rt>ほそ</rt></ruby>くて<ruby>書<rt>か</rt></ruby>きづらい。'],
    ],
    quiz: [
      {
        q: '<ruby>申<rt>もう</rt></ruby>し<ruby>訳<rt>わけ</rt></ruby>ございませんが、<ruby>規定<rt>きてい</rt></ruby>により<ruby>返品<rt>へんぴん</rt></ruby>はお<ruby>受<rt>う</rt></ruby>けし____。',
        opts: ['がたいです', 'づらいです', 'かねないです', 'かねます'],
        a: 3,
        d: 'Penolakan bisnis sangat sopan kepada pelanggan → 〜かねます.',
      },
      {
        q: '<ruby>長年<rt>ながねん</rt></ruby><ruby>信<rt>しん</rt></ruby>じていた<ruby>友人<rt>ゆうじん</rt></ruby>に<ruby>騙<rt>だま</rt></ruby>されるとは、<ruby>本当<rt>ほんとう</rt></ruby>に<ruby>信<rt>しん</rt></ruby>じ____<ruby>出来事<rt>できごと</rt></ruby>だ。',
        opts: ['がたい', 'にくい', 'かねない', 'かねる'],
        a: 0,
        d: 'Pasangan tetap untuk hal yang sangat sulit diterima batin → <ruby>信<rt>しん</rt></ruby>じがたい.',
      },
      {
        q: 'この<ruby>靴<rt>くつ</rt></ruby>は<ruby>少<rt>すこ</rt></ruby>し<ruby>小<rt>ちい</rt></ruby>さくて<ruby>歩<rt>ある</rt></ruby>き____。',
        opts: ['がたい', 'づらい', 'かねない', 'かねる'],
        a: 1,
        d: 'Ketidaknyamanan fisik saat memakai sepatu → <ruby>歩<rt>ある</rt></ruby>きづらい.',
      },
    ],
  },
  {
    id: 'g9',
    title: '次第 vs に応じて vs に沿って vs に基づいて',
    desc: 'Empat pola "sesuai / berdasarkan / tergantung" yang sangat sering muncul berbarengan di pilihan ganda N2.',
    items: [
      ['N＋次第だ', 'Tergantung sepenuhnya pada faktor N (juga Vます＋次第 = segera setelah).', '<ruby>結果<rt>けっか</rt></ruby>は<ruby>努力<rt>どりょく</rt></ruby><ruby>次第<rt>しだい</rt></ruby>だ。'],
      ['N＋に応じて', 'Menyesuaikan secara fleksibel dengan variasi/skala N.', '<ruby>収入<rt>しゅうにゅう</rt></ruby>に<ruby>応<rt>おう</rt></ruby>じて<ruby>税率<rt>ぜいりつ</rt></ruby>が<ruby>変<rt>か</rt></ruby>わる。'],
      ['N＋に沿って', 'Mengikuti jalur, pedoman, atau kebijakan yang sudah ada.', '<ruby>方針<rt>ほうしん</rt></ruby>に<ruby>沿<rt>そ</rt></ruby>って<ruby>進<rt>すす</rt></ruby>める。'],
      ['N＋に基づいて', 'Berlandaskan data, fakta riset, atau hukum objektif.', '<ruby>調査<rt>ちょうさ</rt></ruby><ruby>結果<rt>けっか</rt></ruby>に<ruby>基<rt>もと</rt></ruby>づいて<ruby>判断<rt>はんだん</rt></ruby>する。'],
    ],
    quiz: [
      {
        q: '<ruby>参加<rt>さんか</rt></ruby><ruby>者<rt>しゃ</rt></ruby>の<ruby>人数<rt>にんずう</rt></ruby>____、<ruby>会議<rt>かいぎ</rt></ruby><ruby>室<rt>しつ</rt></ruby>の<ruby>広<rt>ひろ</rt></ruby>さを<ruby>変更<rt>へんこう</rt></ruby>します。',
        opts: ['に<ruby>基<rt>もと</rt></ruby>づいて', 'をめぐって', 'に<ruby>応<rt>おう</rt></ruby>じて', 'に<ruby>沿<rt>そ</rt></ruby>って'],
        a: 2,
        d: 'Menyesuaikan secara dinamis mengikuti variasi jumlah peserta → 〜に<ruby>応<rt>おう</rt></ruby>じて.',
      },
      {
        q: '<ruby>会社<rt>かいしゃ</rt></ruby>の<ruby>新<rt>しん</rt></ruby><ruby>方針<rt>ほうしん</rt></ruby>____、<ruby>業務<rt>ぎょうむ</rt></ruby>マニュアルを<ruby>改定<rt>かいてい</rt></ruby>した。',
        opts: ['に<ruby>限<rt>かぎ</rt></ruby>って', 'に<ruby>反<rt>はん</rt></ruby>して', '<ruby>次第<rt>しだい</rt></ruby>で', 'に<ruby>沿<rt>そ</rt></ruby>って'],
        a: 3,
        d: 'Mengikuti arah/pedoman kebijakan → 〜に<ruby>沿<rt>そ</rt></ruby>って.',
      },
      {
        q: '<ruby>明日<rt>あした</rt></ruby>ハイキングに<ruby>行<rt>い</rt></ruby>くかどうかは、<ruby>天気<rt>てんき</rt></ruby>____だ。',
        opts: ['<ruby>次第<rt>しだい</rt></ruby>', 'に<ruby>応<rt>おう</rt></ruby>じて', 'に<ruby>沿<rt>そ</rt></ruby>って', 'に<ruby>基<rt>もと</rt></ruby>づいて'],
        a: 0,
        d: 'Penentu tunggal hasil ("tergantung cuaca") → <ruby>天気<rt>てんき</rt></ruby><ruby>次第<rt>しだい</rt></ruby>だ.',
      },
    ],
  },
  {
    id: 'g10',
    title: 'ばかりか vs のみならず vs どころか',
    desc: 'Membedakan perluasan searah ("tidak hanya A tapi juga B") vs kontras berlawanan ("jangankan A, malah B").',
    items: [
      ['〜ばかりか', 'Tidak hanya A, bahkan juga B (searah, nada takjub).', '<ruby>英語<rt>えいご</rt></ruby>ばかりかフランス<ruby>語<rt>ご</rt></ruby>も<ruby>話<rt>はな</rt></ruby>せる。'],
      ['〜のみならず', 'Tidak hanya A, melainkan juga B (sangat formal/tulisan).', '<ruby>国内<rt>こくない</rt></ruby>のみならず<ruby>海外<rt>かいがい</rt></ruby>にも<ruby>普及<rt>ふきゅう</rt></ruby>した。'],
      ['〜どころか', 'Jangankan A, kenyataannya malah jauh sebaliknya (kontras).', '<ruby>休<rt>やす</rt></ruby>むどころか<ruby>残業<rt>ざんぎょう</rt></ruby><ruby>続<rt>つづ</rt></ruby>きだ。'],
    ],
    quiz: [
      {
        q: '<ruby>風邪<rt>かぜ</rt></ruby>が<ruby>治<rt>なお</rt></ruby>る____、かえって<ruby>熱<rt>ねつ</rt></ruby>が<ruby>上<rt>あ</rt></ruby>がってしまった。',
        opts: ['のみならず', 'どころか', 'に<ruby>加<rt>くわ</rt></ruby>えて', 'ばかりか'],
        a: 1,
        d: 'Kontras berlawanan (jangankan sembuh, malah demam naik) → 〜どころか.',
      },
      {
        q: '<ruby>今回<rt>こんかい</rt></ruby>の<ruby>災害<rt>さいがい</rt></ruby>は<ruby>地元<rt>じもと</rt></ruby>____、<ruby>全国<rt>ぜんこく</rt></ruby><ruby>経済<rt>けいざい</rt></ruby>にも<ruby>大<rt>おお</rt></ruby>きな<ruby>影響<rt>えいきょう</rt></ruby>を<ruby>与<rt>あた</rt></ruby>えた。',
        opts: ['にしては', 'どころか', 'のみならず', 'どころではなく'],
        a: 2,
        d: 'Perluasan searah gaya berita formal → 〜のみならず.',
      },
      {
        q: '<ruby>彼<rt>かれ</rt></ruby>は<ruby>漢字<rt>かんじ</rt></ruby>が<ruby>読<rt>よ</rt></ruby>める____、<ruby>難<rt>むずか</rt></ruby>しい<ruby>論文<rt>ろんぶん</rt></ruby>まで<ruby>書<rt>か</rt></ruby>ける。',
        opts: ['どころではない', 'くせに', 'どころか', 'ばかりか'],
        a: 3,
        d: 'Menambahkan kemampuan yang lebih tinggi secara searah → 〜ばかりか.',
      },
    ],
  },
  {
    id: 'g11',
    title: 'あげく vs 末に vs きり vs っぱなし',
    desc: 'Pola hasil akhir proses panjang dan keadaan yang terbengkalai/terhenti.',
    items: [
      ['〜あげく', 'Setelah proses panjang, akhirnya malah hasil BURUK/sia-sia.', '<ruby>悩<rt>なや</rt></ruby>んだあげく<ruby>諦<rt>あきら</rt></ruby>めた。'],
      ['〜末に', 'Setelah proses panjang, akhirnya tercapai hasil (bisa positif/negatif).', '<ruby>努力<rt>どりょく</rt></ruby>の<ruby>末<rt>すえ</rt></ruby>に<ruby>優勝<rt>ゆうしょう</rt></ruby>した。'],
      ['〜たきり', 'Sejak saat itu tidak pernah terjadi lagi.', '<ruby>貸<rt>か</rt></ruby>したきり<ruby>戻<rt>もど</rt></ruby>ってこない。'],
      ['〜っぱなし', 'Dibiarkan terus dalam kondisi tidak beres/terbuka.', '<ruby>電気<rt>でんき</rt></ruby>をつけっぱなしで<ruby>寝<rt>ね</rt></ruby>た。'],
    ],
    quiz: [
      {
        q: '<ruby>長年<rt>ながねん</rt></ruby>の<ruby>研究<rt>けんきゅう</rt></ruby>の____、<ruby>画期的<rt>かっきてき</rt></ruby>なバッテリーが<ruby>開発<rt>かいはつ</rt></ruby>された。',
        opts: ['<ruby>末<rt>すえ</rt></ruby>に', 'きり', 'っぱなし', 'あげく'],
        a: 0,
        d: 'Hasil akhir yang POSITIF setelah usaha bertahun-tahun → 〜<ruby>末<rt>すえ</rt></ruby>に (あげく hanya untuk hasil buruk).',
      },
      {
        q: '2<ruby>時間<rt>じかん</rt></ruby>も<ruby>並<rt>なら</rt></ruby>んだ____、<ruby>目<rt>め</rt></ruby>の<ruby>前<rt>まえ</rt></ruby>で<ruby>売<rt>う</rt></ruby>り<ruby>切<rt>き</rt></ruby>れてしまった。',
        opts: ['きり', 'あげく', '<ruby>甲斐<rt>かい</rt></ruby>があって', 'っぱなし'],
        a: 1,
        d: 'Hasil yang sangat mengecewakan setelah lama menunggu → 〜あげく.',
      },
      {
        q: '<ruby>友達<rt>ともだち</rt></ruby>に<ruby>傘<rt>かさ</rt></ruby>を<ruby>貸<rt>か</rt></ruby>した____、まだ<ruby>返<rt>かえ</rt></ruby>してもらっていない。',
        opts: ['あげく', '<ruby>末<rt>すえ</rt></ruby>に', 'きり', 'っぱなし'],
        a: 2,
        d: 'Sejak dipinjamkan tidak ada kelanjutan lagi → <ruby>貸<rt>か</rt></ruby>したきり.',
      },
    ],
  },
  {
    id: 'g12',
    title: 'にかかわらず vs にもかかわらず vs を問わず',
    desc: 'Salah satu jebakan nomor 1 di Bunpou N2: beda satu huruf も mengubah makna total!',
    items: [
      ['〜にもかかわらず', 'MESKIPUN (fakta sudah terjadi, hasil bertentangan).', '<ruby>大雨<rt>おおあめ</rt></ruby>にもかかわらず<ruby>開催<rt>かいさい</rt></ruby>された。'],
      ['〜にかかわらず', 'TERLEPAS DARI (hasil sama untuk kondisi apa pun).', '<ruby>天候<rt>てんこう</rt></ruby>にかかわらず<ruby>開催<rt>かいさい</rt></ruby>します。'],
      ['〜を問わず', 'TANPA MEMANDANG kategori (usia, gender, waktu, cuaca).', '<ruby>年齢<rt>ねんれい</rt></ruby>を<ruby>問<rt>と</rt></ruby>わず<ruby>参加<rt>さんか</rt></ruby>できます。'],
    ],
    quiz: [
      {
        q: '<ruby>強<rt>つよ</rt></ruby>い<ruby>雨<rt>あめ</rt></ruby>が<ruby>降<rt>ふ</rt></ruby>っている____、<ruby>大勢<rt>おおぜい</rt></ruby>のファンが<ruby>会場<rt>かいじょう</rt></ruby>に<ruby>集<rt>あつ</rt></ruby>まった。',
        opts: ['にかかわらず', 'を<ruby>問<rt>と</rt></ruby>わず', 'を<ruby>抜<rt>ぬ</rt></ruby>きにして', 'にもかかわらず'],
        a: 3,
        d: 'Fakta spesifik sedang terjadi (hujan deras) tapi hasil bertentangan → 〜にもかかわらず.',
      },
      {
        q: 'この<ruby>大会<rt>たいかい</rt></ruby>は<ruby>経験<rt>けいけん</rt></ruby>の<ruby>有無<rt>うむ</rt></ruby>____、<ruby>誰<rt>だれ</rt></ruby>でも<ruby>応募<rt>おうぼ</rt></ruby>できます。',
        opts: ['にかかわらず', 'に<ruby>反<rt>はん</rt></ruby>して', 'をもとに', 'にもかかわらず'],
        a: 0,
        d: 'Pasangan kontras <ruby>有無<rt>うむ</rt></ruby> (ada/tidak pengalaman), hasil tetap berlaku → 〜にかかわらず.',
      },
      {
        q: 'この<ruby>図書館<rt>としょかん</rt></ruby>は<ruby>国籍<rt>こくせき</rt></ruby>____<ruby>利用<rt>りよう</rt></ruby>することができる。',
        opts: ['にもかかわらず', 'を<ruby>問<rt>と</rt></ruby>わず', 'に<ruby>際<rt>さい</rt></ruby>して', 'をめぐって'],
        a: 1,
        d: 'Kategori tunggal "kewarganegaraan" → <ruby>国籍<rt>こくせき</rt></ruby>を<ruby>問<rt>と</rt></ruby>わず.',
      },
    ],
  },
  {
    id: 'g13',
    title: '向け vs 向き vs だらけ vs まみれ vs ずくめ',
    desc: 'Sufiks N2 yang sering keluar di soal 語形成 maupun Bunpou.',
    items: [
      ['〜向け', 'Sengaja dibuat/ditargetkan untuk sasaran N.', '<ruby>初心者<rt>しょしんしゃ</rt></ruby><ruby>向<rt>む</rt></ruby>けの<ruby>入門<rt>にゅうもん</rt></ruby><ruby>書<rt>しょ</rt></ruby>。'],
      ['〜向き', 'Cocok secara sifat/karakteristik untuk N.', 'この<ruby>仕事<rt>しごと</rt></ruby>は<ruby>地道<rt>じみち</rt></ruby>な<ruby>人<rt>ひと</rt></ruby><ruby>向<rt>む</rt></ruby>きだ。'],
      ['〜だらけ', 'Penuh dengan hal mengganggu/abstrak atau fisik.', '<ruby>間違<rt>まちが</rt></ruby>いだらけの<ruby>答案<rt>とうあん</rt></ruby>。'],
      ['〜まみれ', 'Berlumuran zat menempel di permukaan (lumpur, keringat, darah).', '<ruby>汗<rt>あせ</rt></ruby>まみれで<ruby>走<rt>はし</rt></ruby>る。'],
      ['〜ずくめ', 'Serba sama / berturut-turut (warna atau hal baik/buruk).', '<ruby>今年<rt>ことし</rt></ruby>はいいことずくめだ。'],
    ],
    quiz: [
      {
        q: 'このアニメは<ruby>小<rt>ちい</rt></ruby>さな<ruby>子供<rt>こども</rt></ruby>____に<ruby>作<rt>つく</rt></ruby>られたものだ。',
        opts: ['だらけ', 'ずくめ', '<ruby>向<rt>む</rt></ruby>け', '<ruby>向<rt>む</rt></ruby>き'],
        a: 2,
        d: 'Sengaja diproduksi dengan target sasaran anak kecil → <ruby>子供<rt>こども</rt></ruby><ruby>向<rt>む</rt></ruby>け.',
      },
      {
        q: '<ruby>雨<rt>あめ</rt></ruby>の<ruby>中<rt>なか</rt></ruby>でサッカーをして、ユニフォームが<ruby>泥<rt>どろ</rt></ruby>____になった。',
        opts: ['<ruby>向<rt>む</rt></ruby>け', '<ruby>気味<rt>ぎみ</rt></ruby>', 'ずくめ', 'まみれ'],
        a: 3,
        d: 'Zat lumpur (<ruby>泥<rt>どろ</rt></ruby>) yang menempel menutupi seragam → <ruby>泥<rt>どろ</rt></ruby>まみれ.',
      },
      {
        q: '<ruby>昇進<rt>しょうしん</rt></ruby>も<ruby>結婚<rt>けっこん</rt></ruby>も<ruby>決<rt>き</rt></ruby>まって、<ruby>今年<rt>ことし</rt></ruby>は<ruby>本当<rt>ほんとう</rt></ruby>にいいこと____だ。',
        opts: ['ずくめ', 'がち', 'だらけ', 'まみれ'],
        a: 0,
        d: 'Serba hal baik berturut-turut → いいことずくめ.',
      },
    ],
  },
  {
    id: 'g14',
    title: 'だけに vs だけあって vs ばかりに',
    desc: 'Tiga pola sebab-akibat dengan nuansa kekaguman, keseimbangan, dan penyesalan.',
    items: [
      ['〜だけあって', 'Memang pantas (SELALU pujian/kagum atas kualitas/reputasi).', 'プロの<ruby>料理人<rt>りょうりにん</rt></ruby>だけあって<ruby>見事<rt>みごと</rt></ruby>だ。'],
      ['〜だけに', 'Justru karena A, hasil B makin terasa (bisa positif atau negatif).', '<ruby>期待<rt>きたい</rt></ruby>が<ruby>大<rt>おお</rt></ruby>きかっただけに<ruby>残念<rt>ざんねん</rt></ruby>だ。'],
      ['〜ばかりに', 'Hanya gara-gara A (SELALU berujung penyesalan/hasil buruk).', '<ruby>寝坊<rt>ねぼう</rt></ruby>したばかりに<ruby>飛行機<rt>ひこうき</rt></ruby>に<ruby>乗<rt>の</rt></ruby>り<ruby>遅<rt>おく</rt></ruby>れた。'],
    ],
    quiz: [
      {
        q: '<ruby>有名<rt>ゆうめい</rt></ruby>なシェフが<ruby>作<rt>つく</rt></ruby>った____、どの<ruby>料理<rt>りょうり</rt></ruby>も<ruby>絶品<rt>ぜっぴん</rt></ruby>だった。',
        opts: ['わりに', 'だけあって', 'ばかりに', 'くせに'],
        a: 1,
        d: 'Pujian yang pantas dengan reputasi koki terkenal → 〜だけあって.',
      },
      {
        q: 'うっかり<ruby>鍵<rt>かぎ</rt></ruby>を<ruby>忘<rt>わす</rt></ruby>れた____、<ruby>家<rt>いえ</rt></ruby>の<ruby>前<rt>まえ</rt></ruby>で2<ruby>時間<rt>じかん</rt></ruby>も<ruby>待<rt>ま</rt></ruby>つ<ruby>羽目<rt>はめ</rt></ruby>になった。',
        opts: ['<ruby>甲斐<rt>かい</rt></ruby>があって', 'だけあって', 'ばかりに', 'おかげで'],
        a: 2,
        d: 'Hanya gara-gara satu keteledoran berakibat buruk → 〜ばかりに.',
      },
      {
        q: 'ずっと<ruby>楽<rt>たの</rt></ruby>しみにしていた<ruby>旅行<rt>りょこう</rt></ruby>____、<ruby>中止<rt>ちゅうし</rt></ruby>になって<ruby>本当<rt>ほんとう</rt></ruby>に<ruby>悲<rt>かな</rt></ruby>しい。',
        opts: ['ばかりに', 'にしては', 'だけあって', 'だけに'],
        a: 3,
        d: 'Justru karena sangat dinantikan, rasa sedihnya makin dalam → 〜だけに.',
      },
    ],
  },
];
