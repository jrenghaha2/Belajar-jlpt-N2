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
      ['〜わりに', 'Perbandingan rasio/standar (bisa いA, なA, V, Nの).', 'この店は安いわりに美味しい。'],
      ['〜にしては', 'Kontras dari standar kategori/fakta (hanya N / V普通形, TIDAK bisa いA langsung).', '子供にしては落ち着いている。'],
      ['〜くせに', 'Nada menyindir/kesal khusus kepada perilaku orang.', '知っているくせに教えてくれない。'],
    ],
    quiz: [
      {
        q: 'このアパートは駅に近い____、家賃が安くて助かる。',
        opts: ['わりに', 'にしては', 'くせに', 'だけに'],
        a: 0,
        d: 'Di depan ada kata sifat-i (近い) → hanya 〜わりに yang cocok (〜にしては tidak menyambung langsung ke いA).',
      },
      {
        q: '彼はまだ小学生____、大人びた話し方をする。',
        opts: ['わりに', 'にしては', 'くせに', 'ばかりに'],
        a: 1,
        d: 'Di depan ada kategori/status langsung (小学生) tanpa の → 〜にしては ("untuk ukuran anak SD").',
      },
      {
        q: '自分で約束した____、ちっとも守らない。',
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
      ['〜かねる', 'Penolakan sangat sopan dalam bisnis / tidak sanggup secara posisi.', '私の一存では決めかねます。'],
      ['〜がたい', 'Sangat sulit secara batin/objektif (dipakai dg 信じる, 許す, 理解する).', '彼の裏切りは許しがたい。'],
      ['〜づらい', 'Tidak nyaman / canggung secara fisik atau sosial.', 'このペンは細くて書きづらい。'],
    ],
    quiz: [
      {
        q: '申し訳ございませんが、規定により返品はお受けし____。',
        opts: ['がたいです', 'づらいです', 'かねないです', 'かねます'],
        a: 3,
        d: 'Penolakan bisnis sangat sopan kepada pelanggan → 〜かねます.',
      },
      {
        q: '長年信じていた友人に騙されるとは、本当に信じ____出来事だ。',
        opts: ['がたい', 'にくい', 'かねない', 'かねる'],
        a: 0,
        d: 'Pasangan tetap untuk hal yang sangat sulit diterima batin → 信じがたい.',
      },
      {
        q: 'この靴は少し小さくて歩き____。',
        opts: ['がたい', 'づらい', 'かねない', 'かねる'],
        a: 1,
        d: 'Ketidaknyamanan fisik saat memakai sepatu → 歩きづらい.',
      },
    ],
  },
  {
    id: 'g9',
    title: '次第 vs に応じて vs に沿って vs に基づいて',
    desc: 'Empat pola "sesuai / berdasarkan / tergantung" yang sangat sering muncul berbarengan di pilihan ganda N2.',
    items: [
      ['N＋次第だ', 'Tergantung sepenuhnya pada faktor N (juga Vます＋次第 = segera setelah).', '結果は努力次第だ。'],
      ['N＋に応じて', 'Menyesuaikan secara fleksibel dengan variasi/skala N.', '収入に応じて税率が変わる。'],
      ['N＋に沿って', 'Mengikuti jalur, pedoman, atau kebijakan yang sudah ada.', '方針に沿って進める。'],
      ['N＋に基づいて', 'Berlandaskan data, fakta riset, atau hukum objektif.', '調査結果に基づいて判断する。'],
    ],
    quiz: [
      {
        q: '参加者の人数____、会議室の広さを変更します。',
        opts: ['に基づいて', 'をめぐって', 'に応じて', 'に沿って'],
        a: 2,
        d: 'Menyesuaikan secara dinamis mengikuti variasi jumlah peserta → 〜に応じて.',
      },
      {
        q: '会社の新方針____、業務マニュアルを改定した。',
        opts: ['に限って', 'に反して', '次第で', 'に沿って'],
        a: 3,
        d: 'Mengikuti arah/pedoman kebijakan → 〜に沿って.',
      },
      {
        q: '明日ハイキングに行くかどうかは、天気____だ。',
        opts: ['次第', 'に応じて', 'に沿って', 'に基づいて'],
        a: 0,
        d: 'Penentu tunggal hasil ("tergantung cuaca") → 天気次第だ.',
      },
    ],
  },
  {
    id: 'g10',
    title: 'ばかりか vs のみならず vs どころか',
    desc: 'Membedakan perluasan searah ("tidak hanya A tapi juga B") vs kontras berlawanan ("jangankan A, malah B").',
    items: [
      ['〜ばかりか', 'Tidak hanya A, bahkan juga B (searah, nada takjub).', '英語ばかりかフランス語も話せる。'],
      ['〜のみならず', 'Tidak hanya A, melainkan juga B (sangat formal/tulisan).', '国内のみならず海外にも普及した。'],
      ['〜どころか', 'Jangankan A, kenyataannya malah jauh sebaliknya (kontras).', '休むどころか残業続きだ。'],
    ],
    quiz: [
      {
        q: '風邪が治る____、かえって熱が上がってしまった。',
        opts: ['のみならず', 'どころか', 'に加えて', 'ばかりか'],
        a: 1,
        d: 'Kontras berlawanan (jangankan sembuh, malah demam naik) → 〜どころか.',
      },
      {
        q: '今回の災害は地元____、全国経済にも大きな影響を与えた。',
        opts: ['にしては', 'どころか', 'のみならず', 'どころではなく'],
        a: 2,
        d: 'Perluasan searah gaya berita formal → 〜のみならず.',
      },
      {
        q: '彼は漢字が読める____、難しい論文まで書ける。',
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
      ['〜あげく', 'Setelah proses panjang, akhirnya malah hasil BURUK/sia-sia.', '悩んだあげく諦めた。'],
      ['〜末に', 'Setelah proses panjang, akhirnya tercapai hasil (bisa positif/negatif).', '努力の末に優勝した。'],
      ['〜たきり', 'Sejak saat itu tidak pernah terjadi lagi.', '貸したきり戻ってこない。'],
      ['〜っぱなし', 'Dibiarkan terus dalam kondisi tidak beres/terbuka.', '電気をつけっぱなしで寝た。'],
    ],
    quiz: [
      {
        q: '長年の研究の____、画期的なバッテリーが開発された。',
        opts: ['末に', 'きり', 'っぱなし', 'あげく'],
        a: 0,
        d: 'Hasil akhir yang POSITIF setelah usaha bertahun-tahun → 〜末に (あげく hanya untuk hasil buruk).',
      },
      {
        q: '2時間も並んだ____、目の前で売り切れてしまった。',
        opts: ['きり', 'あげく', '甲斐があって', 'っぱなし'],
        a: 1,
        d: 'Hasil yang sangat mengecewakan setelah lama menunggu → 〜あげく.',
      },
      {
        q: '友達に傘を貸した____、まだ返してもらっていない。',
        opts: ['あげく', '末に', 'きり', 'っぱなし'],
        a: 2,
        d: 'Sejak dipinjamkan tidak ada kelanjutan lagi → 貸したきり.',
      },
    ],
  },
  {
    id: 'g12',
    title: 'にかかわらず vs にもかかわらず vs を問わず',
    desc: 'Salah satu jebakan nomor 1 di Bunpou N2: beda satu huruf も mengubah makna total!',
    items: [
      ['〜にもかかわらず', 'MESKIPUN (fakta sudah terjadi, hasil bertentangan).', '大雨にもかかわらず開催された。'],
      ['〜にかかわらず', 'TERLEPAS DARI (hasil sama untuk kondisi apa pun).', '天候にかかわらず開催します。'],
      ['〜を問わず', 'TANPA MEMANDANG kategori (usia, gender, waktu, cuaca).', '年齢を問わず参加できます。'],
    ],
    quiz: [
      {
        q: '強い雨が降っている____、大勢のファンが会場に集まった。',
        opts: ['にかかわらず', 'を問わず', 'を抜きにして', 'にもかかわらず'],
        a: 3,
        d: 'Fakta spesifik sedang terjadi (hujan deras) tapi hasil bertentangan → 〜にもかかわらず.',
      },
      {
        q: 'この大会は経験の有無____、誰でも応募できます。',
        opts: ['にかかわらず', 'に反して', 'をもとに', 'にもかかわらず'],
        a: 0,
        d: 'Pasangan kontras 有無 (ada/tidak pengalaman), hasil tetap berlaku → 〜にかかわらず.',
      },
      {
        q: 'この図書館は国籍____利用することができる。',
        opts: ['にもかかわらず', 'を問わず', 'に際して', 'をめぐって'],
        a: 1,
        d: 'Kategori tunggal "kewarganegaraan" → 国籍を問わず.',
      },
    ],
  },
  {
    id: 'g13',
    title: '向け vs 向き vs だらけ vs まみれ vs ずくめ',
    desc: 'Sufiks N2 yang sering keluar di soal 語形成 maupun Bunpou.',
    items: [
      ['〜向け', 'Sengaja dibuat/ditargetkan untuk sasaran N.', '初心者向けの入門書。'],
      ['〜向き', 'Cocok secara sifat/karakteristik untuk N.', 'この仕事は地道な人向きだ。'],
      ['〜だらけ', 'Penuh dengan hal mengganggu/abstrak atau fisik.', '間違いだらけの答案。'],
      ['〜まみれ', 'Berlumuran zat menempel di permukaan (lumpur, keringat, darah).', '汗まみれで走る。'],
      ['〜ずくめ', 'Serba sama / berturut-turut (warna atau hal baik/buruk).', '今年はいいことずくめだ。'],
    ],
    quiz: [
      {
        q: 'このアニメは小さな子供____に作られたものだ。',
        opts: ['だらけ', 'ずくめ', '向け', '向き'],
        a: 2,
        d: 'Sengaja diproduksi dengan target sasaran anak kecil → 子供向け.',
      },
      {
        q: '雨の中でサッカーをして、ユニフォームが泥____になった。',
        opts: ['向け', '気味', 'ずくめ', 'まみれ'],
        a: 3,
        d: 'Zat lumpur (泥) yang menempel menutupi seragam → 泥まみれ.',
      },
      {
        q: '昇進も結婚も決まって、今年は本当にいいこと____だ。',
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
      ['〜だけあって', 'Memang pantas (SELALU pujian/kagum atas kualitas/reputasi).', 'プロの料理人だけあって見事だ。'],
      ['〜だけに', 'Justru karena A, hasil B makin terasa (bisa positif atau negatif).', '期待が大きかっただけに残念だ。'],
      ['〜ばかりに', 'Hanya gara-gara A (SELALU berujung penyesalan/hasil buruk).', '寝坊したばかりに飛行機に乗り遅れた。'],
    ],
    quiz: [
      {
        q: '有名なシェフが作った____、どの料理も絶品だった。',
        opts: ['わりに', 'だけあって', 'ばかりに', 'くせに'],
        a: 1,
        d: 'Pujian yang pantas dengan reputasi koki terkenal → 〜だけあって.',
      },
      {
        q: 'うっかり鍵を忘れた____、家の前で2時間も待つ羽目になった。',
        opts: ['甲斐があって', 'だけあって', 'ばかりに', 'おかげで'],
        a: 2,
        d: 'Hanya gara-gara satu keteledoran berakibat buruk → 〜ばかりに.',
      },
      {
        q: 'ずっと楽しみにしていた旅行____、中止になって本当に悲しい。',
        opts: ['ばかりに', 'にしては', 'だけあって', 'だけに'],
        a: 3,
        d: 'Justru karena sangat dinantikan, rasa sedihnya makin dalam → 〜だけに.',
      },
    ],
  },
];
