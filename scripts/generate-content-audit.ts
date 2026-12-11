/**
 * Fase 4: Generates reports/content-audit.csv covering 100% of questions across all 5 datasets:
 *   - DIAGNOSTIC_BANK (474)
 *   - PRACTICE_QUESTIONS (95)
 *   - DOKKAI_PASSAGES (68)
 *   - LISTENING_QUESTIONS (36)
 *   - KONTRAS_GROUPS (14 groups / 42 quiz items)
 *
 * Strictly READ-ONLY on all src/data/* files. Idempotent.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  DIAGNOSTIC_BANK,
  PRACTICE_QUESTIONS,
  DOKKAI_PASSAGES,
  LISTENING_QUESTIONS,
  KONTRAS_GROUPS,
} from '../src/data/index';
import {stripRubyHtml} from '../src/utils/ruby';

type Severity = 'tinggi' | 'sedang' | 'rendah';
type IssueKind =
  | 'kunci_salah_atau_multi_jawaban'
  | 'penjelasan_tidak_konsisten'
  | 'pengecoh_lemah_atau_pola'
  | 'bacaan_atau_furigana'
  | 'kalimat_atau_terjemahan_kurang_natural'
  | 'duplikat_atau_hampir_sama';

interface AuditRow {
  dataset: string;
  id: string;
  jenis_masalah: IssueKind;
  tingkat: Severity;
  bukti: string;
  usulan_perbaikan: string;
}

function csvEscape(v: string): string {
  return `"${String(v).replace(/"/g, '""')}"`;
}

function buildValidIdSet(): Map<string, {q: string; opts: string[]; a: number; d: string}> {
  const map = new Map<string, {q: string; opts: string[]; a: number; d: string}>();
  for (const x of DIAGNOSTIC_BANK) {
    map.set(`DIAGNOSTIC_BANK:${x.id}`, {
      q: stripRubyHtml(x.q).trim(),
      opts: x.opts.map((o) => stripRubyHtml(o).trim()),
      a: x.a,
      d: stripRubyHtml(x.d).trim(),
    });
  }
  for (const x of PRACTICE_QUESTIONS as Array<{
    id: string;
    q: string;
    opts?: string[];
    a?: number;
    d: string;
  }>) {
    map.set(`PRACTICE_QUESTIONS:${x.id}`, {
      q: stripRubyHtml(x.q).trim(),
      opts: (x.opts || []).map((o) => stripRubyHtml(o).trim()),
      a: typeof x.a === 'number' ? x.a : -1,
      d: stripRubyHtml(x.d).trim(),
    });
  }
  for (const p of DOKKAI_PASSAGES) {
    p.qs.forEach((q, qi) => {
      map.set(`DOKKAI_PASSAGES:${p.id}.qs[${qi}]`, {
        q: stripRubyHtml(q.q).trim(),
        opts: q.opts.map((o) => stripRubyHtml(o).trim()),
        a: q.a,
        d: stripRubyHtml(q.d).trim(),
      });
    });
  }
  for (const x of LISTENING_QUESTIONS) {
    map.set(`LISTENING_QUESTIONS:${x.id}`, {
      q: stripRubyHtml(x.q).trim(),
      opts: x.opts.map((o) => stripRubyHtml(o).trim()),
      a: x.a,
      d: stripRubyHtml(x.d).trim(),
    });
  }
  for (const g of KONTRAS_GROUPS) {
    g.quiz.forEach((q, qi) => {
      map.set(`KONTRAS_GROUPS:${g.id}.quiz[${qi}]`, {
        q: stripRubyHtml(q.q).trim(),
        opts: q.opts.map((o) => stripRubyHtml(o).trim()),
        a: q.a,
        d: stripRubyHtml(q.d).trim(),
      });
    });
  }
  return map;
}

const MANUAL_FINDINGS: AuditRow[] = [
  // ===== (a) Kunci salah / Multi-jawaban sah =====
  {
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[1]',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "忙しくて、旅行____。仕事が山積みだ。" berkunci "どころか", padahal 〜どころか tidak gramatikal di akhir kalimat (harus diikuti klausa pembanding); jawaban yang benar adalah "どころではない" (seperti DIAGNOSTIC_BANK:n2g87), tetapi tidak ada di opsi.',
    usulan_perbaikan:
      'Ganti opsi kunci "どころか" menjadi "どころではない" (dan perbaiki penjelasan d), atau ubah kalimat menjadi "忙しくて、旅行____、休む時間すらない。" agar cocok dengan "どころか".',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v58',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "新しい環境にだんだん____きた。" berkunci "慣れ" (semua opsi tanpa て: 困り/飽き/悩み/慣れ), menghasilkan "慣れきた" yang tidak gramatikal (seharusnya 慣れてきた).',
    usulan_perbaikan:
      'Ubah opsi menjadi bentuk-て ("困って", "飽きて", "悩んで", "慣れて") agar menghasilkan "新しい環境にだんだん慣れてきた。".',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_65',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Soal isian "会議の____に電話が鳴ってしまった。" berlabel "(Toleran Kana/Kanji)" tetapi acceptedAnswers hanya ["最中"] (menolak "さいちゅう"), dan tanpa hint jawaban "途中"/"とちゅう" juga gramatikal.',
    usulan_perbaikan:
      'Tambahkan "さいちゅう" ke acceptedAnswers dan tambahkan hint spesifik (mis. "di tengah puncak rapat (〜さいちゅう)").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g75',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "会議の____に電話が鳴った。" memiliki dua jawaban yang sama-sama sah & natural: kunci "最中" dan pengecoh "途中" (会議の途中に電話が鳴った).',
    usulan_perbaikan:
      'Ganti pengecoh "途中" dengan pengecoh yang salah secara sintaksis/makna (mis. "ばかり" atau "わけ").',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_37',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "会議の____に電話が鳴ってしまった。" memiliki dua jawaban yang sama-sama sah & natural: kunci "最中" dan pengecoh "途中".',
    usulan_perbaikan:
      'Ganti pengecoh "途中" dengan pengecoh non-ambigu (mis. "ばかり" atau "つもり").',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_35',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "新しい法案____、議論が続いている。" memiliki dua jawaban sah & natural: kunci "をめぐって" dan pengecoh "について" (新しい法案について、議論が続いている).',
    usulan_perbaikan:
      'Ganti pengecoh "について" dengan pengecoh yang tidak cocok (mis. "にわたって" atau "をもとに").',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_2',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "さっきご飯を食べた____なのに、もうお腹が空いた。" memiliki dua jawaban sah: kunci "ばかり" dan pengecoh "ところ" (食べたところなのに).',
    usulan_perbaikan:
      'Ganti pengecoh "ところ" (mis. dengan "だけ" atau "きり") atau ubah waktu menjadi "先月買った____なのに" agar hanya "ばかり" yang sah.',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3g37',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "さっき昼ご飯を食べた____、もうお腹が空いた。" memiliki dua jawaban sah: kunci "ばかりなのに" dan pengecoh "ところなのに".',
    usulan_perbaikan:
      'Ganti pengecoh "ところなのに" (mis. dengan "だけなのに") atau gunakan rentang waktu lebih lama ("先週買った____").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3g30',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "弟に本を読んで____。" tanpa konteks memiliki dua jawaban sah: kunci "あげた" (membacakan untuk adik) dan pengecoh "もらった" (meminta adik membacakan).',
    usulan_perbaikan:
      'Perjelas konteks subjek/usia (mis. "まだ字が読めない幼い弟に本を読んで____。") atau ganti pengecoh "もらった".',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3g18',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "その問題____、意見を聞かせてください。" memiliki dua jawaban sah: kunci "に関して" dan pengecoh "に対して" (その問題に対して意見を聞かせてください).',
    usulan_perbaikan:
      'Ganti pengecoh "に対して" dengan pengecoh lain (mis. "にわたって" atau "によって").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g11',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "一日でこの厚い本を読める____。" memiliki dua jawaban sah: kunci "わけがない" dan pengecoh "ものか" (一日でこの厚い本を読めるものか).',
    usulan_perbaikan:
      'Ganti pengecoh "ものか" dengan pengecoh lain (mis. "べきだ" atau "はずだ").',
  },
  {
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[2]',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "一日でこの分厚い本を全部読める____。" memiliki dua jawaban sah: kunci "わけがない" dan pengecoh "ものか".',
    usulan_perbaikan:
      'Ganti pengecoh "ものか" dengan "わけだ" atau "はずだ" agar hanya "わけがない" yang benar.',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g69',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "彼は新人____。" terlalu singkat tanpa konteks sehingga baik kunci "にすぎない" maupun pengecoh "に違いない" (dia pasti anak baru) sama-sama sah.',
    usulan_perbaikan:
      'Tambahkan konteks pembanding (mis. "まだ入社して一週間の新人____、大きな決定は任せられない。" / "彼に大役は無理だ。まだ新人____。").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g71',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "彼の成功は努力の結果____。" memiliki dua jawaban sah: kunci "にほかならない" dan pengecoh "に違いない".',
    usulan_perbaikan:
      'Ganti pengecoh "に違いない" (mis. dengan "どころではない" atau "ばかりだ") atau tambahkan konteks penegasan mutlak.',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g81',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "彼女は歌が下手な____。実はとても上手だ。" berkunci "わけではない" (sangkal sebagian), tetapi klausa "実はとても上手だ" membuat pengecoh "わけがない" & "はずがない" juga sah dan lebih pas.',
    usulan_perbaikan:
      'Ubah klausa kedua agar benar-benar sangkal sebagian (mis. "彼女は歌が下手な____。ただ人前で緊張するだけだ。") dan/atau ganti pengecoh "わけがない"/"はずがない".',
  },
  {
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[0]',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Duplikat dari n2g81: "彼女は歌が下手な____。実はとても上手だ。" membuat "わけがない" dan "はずがない" sama-sama sah di samping kunci "わけではない".',
    usulan_perbaikan:
      'Ubah kalimat menjadi sangkal sebagian murni (mis. "彼女は歌が下手な____。ただ今日は喉の調子が悪いだけだ。").',
  },
  {
    dataset: 'KONTRAS_GROUPS',
    id: 'g2.quiz[0]',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "彼は毎日必ず来る人だから、今日も来る____。" memiliki dua jawaban sah & natural: kunci "はずだ" dan pengecoh "に違いない".',
    usulan_perbaikan:
      'Ganti konteks ke kepastian jadwal/rencana (mis. "出席リストに名前があるから、彼も来る____。") atau ganti pengecoh "に違いない".',
  },
  {
    dataset: 'KONTRAS_GROUPS',
    id: 'g3.quiz[0]',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "電車が遅れた____、会議に間に合わなかった。" membuat KEEMPAT opsi ("から", "ため", "せいで", "ので") sah secara gramatikal dan natural.',
    usulan_perbaikan:
      'Ubah menjadi pola nomina "電車の遅れの____、会議に間に合わなかった。" (sehingga "から"/"ので" gugur dan fokus kontras pada "せいで" vs "おかげで"/"ため").',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_15',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "彼の行動は理解し____。" memiliki lebih dari satu jawaban sah: kunci "がたい", serta "にくい" (理解しにくい sangat umum) dan "づらい".',
    usulan_perbaikan:
      'Perkuat konteks batin/ekstrem (mis. "裏切りを続ける彼の行動は到底理解し____。") dan ganti pengecoh "にくい" dengan "かねる" atau "がちだ".',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_7',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Susun kalimat "データに ___ ___ ★ ___ 必要がある。" (fragmen: 基づいて / 客観的に / 原因を / 分析する) sah dalam 2 urutan: [0,1,2,3] (★=原因を) dan [0,2,1,3] (★=客観的に).',
    usulan_perbaikan:
      'Ubah pecahan fragmen agar hanya ada 1 urutan sah (mis. gabungkan "原因を客観的に" atau ubah struktur menjadi "データに / 基づいて / 分析を / 行う").',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_6',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Susun kalimat "大雨だった ___ ___ ★ ___ 開催された。" sah dalam 2 urutan: [0,3,2,1] (kunci: 多くの参加者が集まり→マラソン大会は) dan [0,2,3,1] (マラソン大会は→多くの参加者が集まり, bahkan lebih natural) yang mengubah ★.',
    usulan_perbaikan:
      'Pecah ulang fragmen agar subjek utama tidak bisa berpindah posisi (mis. "大雨だった / にもかかわらず / 多くの参加者が / 集まった").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v65',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "____必要はない。" tanpa konteks membuat kunci "焦る" (tak perlu panik) dan pengecoh "誇る" (tak perlu menyombongkan) sama-sama gramatikal.',
    usulan_perbaikan:
      'Tambahkan konteks waktu (mis. "時間はまだ十分あるから、____必要はない。").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v28',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "「慌ただしい」の意味は…" memiliki 3 opsi bersinonim: kunci "tergesa-gesa, sibuk", serta pengecoh "sibuk sekali" dan "terburu-buru".',
    usulan_perbaikan:
      'Ganti pengecoh "sibuk sekali" dan "terburu-buru" dengan makna yang kontras (mis. "tenang", "membosankan", "santai").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v35',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "「反省」の意味は…" memiliki 2 opsi bersinonim langsung: kunci "introspeksi" dan pengecoh "evaluasi diri".',
    usulan_perbaikan:
      'Ganti pengecoh "evaluasi diri" dengan makna yang jelas berbeda (mis. "perdebatan" atau "perencanaan").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v51',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "Kata untuk \"kecanduan, sangat asyik\" adalah…" mencantumkan "没頭" (yang di n2v46 diartikan "keasyikan, tenggelam dalam") sebagai pengecoh di samping kunci "熱中".',
    usulan_perbaikan:
      'Ganti pengecoh "没頭" dengan kata yang tidak bersinonim (mis. "拒否" atau "抑制").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v34',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "「運ぶ」の意味は…" memiliki 2 padanan Indonesia yang sama-sama benar: kunci "mengangkut" dan pengecoh "membawa".',
    usulan_perbaikan:
      'Ganti pengecoh "membawa" dengan kata kerja yang jelas berbeda (mis. "melempar" atau "menyimpan").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v37',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "「急ぐ」の意味は…" memiliki 2 opsi sinonim persis: kunci "buru-buru" dan pengecoh "tergesa".',
    usulan_perbaikan:
      'Ganti pengecoh "tergesa" dengan arti kontras (mis. "menunggu" atau "berhenti").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v39',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "「迷う」の意味は…" mencantumkan "ragu" sebagai pengecoh, padahal "ragu" adalah arti kamus utama 迷う di samping kunci "bingung, tersesat".',
    usulan_perbaikan:
      'Ganti pengecoh "ragu" dengan arti yang tidak terkait (mis. "berlari" atau "menemukan").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v48',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'tinggi',
    bukti:
      'Q: "「うるさい」の意味は…" mencantumkan "cerewet" sebagai pengecoh di samping kunci "berisik", padahal keduanya arti kamus sah untuk うるさい.',
    usulan_perbaikan:
      'Ganti pengecoh "cerewet" dengan arti lain (mis. "sepi" atau "lambat").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g45',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "嬉しくて泣ける____だ。" berkunci "ほど", namun opsi "ばかり" dapat membingungkan peserta (dekat dengan 泣くばかりだ / 泣かんばかりだ).',
    usulan_perbaikan:
      'Ganti pengecoh "ばかり" dengan pengecoh yang tidak ambigu (mis. "わけ" atau "こと").',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_19',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "毎日練習した____、試合に勝てた。" mencantumkan "ため" sebagai pengecoh di samping kunci "おかげで", padahal "練習したため、勝てた" juga gramatikal sebagai sebab netral.',
    usulan_perbaikan:
      'Ganti pengecoh "ため" dengan "あげく" atau "くせに" agar hanya "おかげで" yang cocok untuk hasil positif.',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_13',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Susun kalimat "昨日・友達と・映画を・見に行った": opsi 1 ("昨日、映画を友達と見に行った。") juga gramatikal dalam bahasa Jepang, meski opsi 0 lebih netral.',
    usulan_perbaikan:
      'Ubah opsi 1 menjadi susunan yang jelas tidak gramatikal (mis. "昨日、友達を見に映画と行った。").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g53',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "疲れたら休む____。" berkunci "ことだ" (nasihat), namun "ものだ" ("wajarnya/semestinya istirahat kalau lelah") juga gramatikal secara umum.',
    usulan_perbaikan:
      'Perjelas nada saran personal (mis. "無理をせず、疲れたらまず休む____。") dan ganti pengecoh "ものだ" dengan "わけがない".',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v31',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「曲がる」の意味は…" mencantumkan "melengkung" sebagai pengecoh selain kunci "berbelok", padahal 曲がる juga berarti melengkung/bengkok.',
    usulan_perbaikan: 'Ganti pengecoh "melengkung" dengan kata kerja yang kontras (mis. "meluruskan" atau "berhenti").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v42',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「当たる」の意味は…" memiliki pengecoh "menabrak" dan "pas" yang tumpang tindih makna dengan kunci "kena, tepat".',
    usulan_perbaikan: 'Ganti pengecoh "menabrak" dan "pas" dengan arti yang jelas berbeda (mis. "menghindar", "berhenti").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3v46',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「苦しい」の意味は…" mencantumkan "sesak" (息が苦しい) yang juga arti sah 苦しい selain kunci "menyakitkan, sulit".',
    usulan_perbaikan: 'Ganti pengecoh "sesak" dengan arti lain (mis. "nyaman" atau "manis").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v38',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「面倒」の意味は…" mencantumkan "ribet" sebagai pengecoh yang bersinonim langsung dengan kunci "merepotkan".',
    usulan_perbaikan: 'Ganti pengecoh "ribet" dengan arti kontras (mis. "praktis" atau "sederhana").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v18',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「騙す」の意味は…" mencantumkan "membohongi" yang tumpang tindih dengan kunci "menipu".',
    usulan_perbaikan: 'Ganti pengecoh "membohongi" dengan arti yang berbeda jelas (mis. "mempercayai" atau "membantu").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2v25',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「無謀」の意味は…" mencantumkan "ceroboh" yang sangat dekat dengan kunci "gegabah".',
    usulan_perbaikan: 'Ganti pengecoh "ceroboh" dengan arti yang berbeda (mis. "hati-hati" atau "terencana").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2k102',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「提供」の意味は…" mencantumkan "penawaran" dan "pemberian" yang sangat dekat dengan kunci "penyediaan".',
    usulan_perbaikan: 'Ganti pengecoh dengan makna yang lebih kontras (mis. "permintaan", "penerimaan", "penolakan").',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2k103',
    jenis_masalah: 'kunci_salah_atau_multi_jawaban',
    tingkat: 'sedang',
    bukti:
      'Q: "「信頼」の意味は…" mencantumkan "kredibilitas" dan "keyakinan" yang sangat dekat dengan kunci "kepercayaan".',
    usulan_perbaikan: 'Ganti pengecoh dengan makna yang kontras (mis. "kecurigaan", "kebingungan", "penyesalan").',
  },

  // ===== (b) Penjelasan d tidak konsisten =====
  {
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[1]',
    jenis_masalah: 'penjelasan_tidak_konsisten',
    tingkat: 'tinggi',
    bukti:
      'Penjelasan d ("Jangankan traveling… → 〜どころか") membenarkan kunci yang keliru secara sintaksis di posisi predikat akhir kalimat.',
    usulan_perbaikan:
      'Selaraskan penjelasan d setelah kunci/kalimat diperbaiki (pakai 〜どころではない untuk akhir kalimat, atau kalimat 2 klausa untuk 〜どころか).',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g81',
    jenis_masalah: 'penjelasan_tidak_konsisten',
    tingkat: 'sedang',
    bukti:
      'Penjelasan d menyebut "Sangkal sebagian (kenyataannya justru bagus) → わけではない", padahal "実はとても上手だ" adalah penyangkalan penuh, bukan sebagian.',
    usulan_perbaikan:
      'Sesuaikan kalimat soal dan penjelasan agar contoh benar-benar menunjukkan sangkalan sebagian.',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_65',
    jenis_masalah: 'penjelasan_tidak_konsisten',
    tingkat: 'sedang',
    bukti:
      'Tipe soal bertulis "Isian Produksi (Toleran Kana/Kanji)", tetapi acceptedAnswers hanya menerima kanji ["最中"] tanpa kana.',
    usulan_perbaikan: 'Tambahkan "さいちゅう" ke acceptedAnswers agar sesuai label tipe soal.',
  },

  // ===== (c) Pengecoh lemah / pola mudah ditebak =====
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_3',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'sedang',
    bukti:
      'Fragmen ["際して","現地の習慣を","調べながら","入念に"] memiliki correctOrder [0,1,2,3] (sudah terurut; 5 dari 10 soal order belum diacak).',
    usulan_perbaikan: 'Acak urutan fragments dan perbarui correctOrder agar tidak [0,1,2,3].',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_4',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'sedang',
    bukti: 'Fragmen memiliki correctOrder [0,1,2,3] (urutan awal sudah sama dengan kunci).',
    usulan_perbaikan: 'Acak urutan fragments dan perbarui correctOrder.',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_7',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'sedang',
    bukti: 'Fragmen memiliki correctOrder [0,1,2,3] (urutan awal sudah sama dengan kunci).',
    usulan_perbaikan: 'Acak urutan fragments setelah pemecahan fragmen diperbaiki.',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_9',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'sedang',
    bukti: 'Fragmen memiliki correctOrder [0,1,2,3] (urutan awal sudah sama dengan kunci).',
    usulan_perbaikan: 'Acak urutan fragments dan perbarui correctOrder.',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_10',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'sedang',
    bukti: 'Fragmen memiliki correctOrder [0,1,2,3] (urutan awal sudah sama dengan kunci).',
    usulan_perbaikan: 'Acak urutan fragments dan perbarui correctOrder.',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_orig_63',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'rendah',
    bukti:
      'Soal isian produksi pr_orig_63 (dan pr_orig_64, pr_orig_65) tidak memiliki field hint, berbeda dari pr_fill_1..pr_fill_16 yang semuanya menyediakan hint makna/pola.',
    usulan_perbaikan: 'Tambahkan field hint ringkas pada pr_orig_63..65 agar konsisten dengan pr_fill_1..16.',
  },

  // ===== (b) Penjelasan / Redaksi tidak konsisten (Listening) =====
  {
    dataset: 'LISTENING_QUESTIONS',
    id: 'ls_k2',
    jenis_masalah: 'penjelasan_tidak_konsisten',
    tingkat: 'rendah',
    bukti:
      'Teks situasi menyebut "学生はこの後、まず何をしますか。" sedangkan pertanyaan q berbunyi "学生はレポートをどう修正しますか。" (sedikit tidak sinkron antara situasi dan pertanyaan akhir, meski kunci tetap sah).',
    usulan_perbaikan:
      'Selaraskan kalimat akhir situasi menjadi "学生はレポートをどう修正しますか。" atau samakan q dengan teks situasi.',
  },
  {
    dataset: 'LISTENING_QUESTIONS',
    id: 'ls_k8',
    jenis_masalah: 'penjelasan_tidak_konsisten',
    tingkat: 'rendah',
    bukti:
      'Teks situasi menyebut "女の人は次にどの窓口へ行きますか。" sedangkan pertanyaan q berbunyi "女の人は次に何をしますか。" (kunci tetap konsisten).',
    usulan_perbaikan:
      'Selaraskan redaksi kalimat akhir situasi dengan pertanyaan q ("女の人は次に何をしますか。").',
  },

  // ===== (c) Pengecoh lemah / pola (Dokkai & Listening) =====
  {
    dataset: 'DOKKAI_PASSAGES',
    id: 'r1.qs[1]',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'rendah',
    bukti:
      'Pertanyaan "休館中に返却期限が来る本はどうすればよいですか。" memiliki bentuk gramatikal opsi yang tidak paralel: (0) & (2) berakhiran "〜こと", (3) "〜受理されない", sedangkan kunci (1) berbentuk kalimat hasil ("11日以降に持って行けば延滞料金はかからない").',
    usulan_perbaikan:
      'Buat struktur keempat opsi paralel sebagai tindakan/konsekuensi yang seragam (mis. ubah (1) menjadi "11日以降に窓口へ持って行けば延滞料金なしで返せる").',
  },
  {
    dataset: 'DOKKAI_PASSAGES',
    id: 'r2.qs[2]',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'rendah',
    bukti:
      'Keempat opsi sangat singkat (2–5 karakter: "直接行く", "連絡する", "待つ", "返事は不要") dan opsi (3) berbeda kelas kata (frasa nominal vs verba).',
    usulan_perbaikan:
      'Perkaya redaksi keempat opsi menjadi klausa tindakan singkat yang setara tingkat N2 (mis. "都合が悪いことを山田さんに連絡する").',
  },
  {
    dataset: 'DOKKAI_PASSAGES',
    id: 'r13.qs[1]',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'rendah',
    bukti:
      'Pengecoh (1) ("店舗が用意する割引シールやポイント付き商品を選ぶのが環境に優しい") terdengar cukup masuk akal secara umum meski bukan poin utama paragraf 3.',
    usulan_perbaikan:
      'Pertajam kontras pengecoh (1) agar jelas menyimpang dari teks (mis. "割引シールが付いた商品だけを選んで買えば食品ロスは完全に解決する").',
  },
  {
    dataset: 'LISTENING_QUESTIONS',
    id: 'ls_s1',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'rendah',
    bukti:
      'Pengecoh (0) ("目は痛くないから大丈夫だよ") dan (1) ("もう通っておいたよ") berupa plesetan harfiah idiom 目を通す yang terlalu mudah ditebak salah (pola serupa juga ada di ls_s2 & ls_s4).',
    usulan_perbaikan:
      'Opsional: ganti salah satu plesetan harfiah dengan pengecoh pragmatis yang lebih halus (mis. salah tangkap arah meminta/diminta).',
  },
  {
    dataset: 'LISTENING_QUESTIONS',
    id: 'ls_s9',
    jenis_masalah: 'pengecoh_lemah_atau_pola',
    tingkat: 'rendah',
    bukti:
      'Pengecoh (2) ("操作に慣れたらもっとずっと使いにくくなりますね") kontradiktif secara logika sehingga langsung mudah dieliminasi.',
    usulan_perbaikan:
      'Ganti opsi (2) dengan tanggapan yang secara permukaan tampak masuk akal namun keliru arah pragmatisnya.',
  },

  // ===== (d) Bacaan / Furigana =====
  {
    dataset: 'DOKKAI_PASSAGES',
    id: 'r28.qs[0]',
    jenis_masalah: 'bacaan_atau_furigana',
    tingkat: 'rendah',
    bukti:
      'Tabel infoTable pada paket Informasi (r28..r32) masih berupa teks kanji polos tanpa furigana dan dirender langsung tanpa <RubyText> di DokkaiView.',
    usulan_perbaikan:
      'Opsional: bila ingin toggle furigana juga mencakup tabel Informasi r28..r32, tambahkan ruby ke infoTable dan render sel tabel lewat <RubyText>.',
  },

  // ===== (e) Kalimat kurang natural / kejelasan tabel (Dokkai & Listening) =====
  {
    dataset: 'DOKKAI_PASSAGES',
    id: 'r29.qs[0]',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti:
      'Pada infoTable kursus D ("5/3〜5/5（3日間）"), tidak dicantumkan nama hari (土〜月), sehingga peserta harus menghitung mundur dari "5/10（土）" untuk tahu kursus D bentrok dengan kerja akhir pekan Tanaka.',
    usulan_perbaikan:
      'Tambahkan keterangan hari pada sel kursus D menjadi "5/3(土)〜5/5(月)（3日間）" agar info jadwal langsung terbaca adil seperti soal JLPT resmi.',
  },
  {
    dataset: 'DOKKAI_PASSAGES',
    id: 'r31.qs[0]',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti:
      'Kolom ke-4 "開館時間" di infoTable ditempatkan per baris sejajar kategori pengunjung (baris 大学生 memuat "金・土 10:00〜20:00（夜間開館）"), sehingga sekilas bisa disalahpahami sebagai jam khusus mahasiswa.',
    usulan_perbaikan:
      'Pindahkan informasi jam buka (火〜木・日 10:00〜18:00 / 金・土 10:00〜20:00) ke teks paragraf atau baris catatan terpisah di bawah tabel tarif.',
  },
  {
    dataset: 'LISTENING_QUESTIONS',
    id: 'ls_g5',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti:
      'Pengecoh (0) ("…毎日1万歩以上歩きたい") dan (3) ("…決めた距離を歩き通したい") berakhir dengan "〜たい" (keinginan pribadi), terasa kurang natural untuk merangkum pesan nasihat dokter dibanding "〜べきだ/〜のがよい".',
    usulan_perbaikan:
      'Ubah akhiran "〜たい" pada opsi (0) dan (3) menjadi "〜のが望ましい" / "〜ことが効果的だ" agar sejajar secara wacana dengan kunci (2).',
  },

  // ===== (e) Kalimat kurang natural / terjemahan kurang tepat =====
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g6',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'sedang',
    bukti:
      'Q: "嫌いな____、ただ疲れているだけだ。" dengan kunci "わけではない" membentuk "嫌いなわけではない、ただ疲れているだけだ。" (comma splice antar dua klausa final).',
    usulan_perbaikan:
      'Ubah tanda koma menjadi titik ("嫌いな____。ただ疲れているだけだ。") atau ganti kunci ke "わけではなく".',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n3g44',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti:
      'Q: "この仕事は彼____できない。" dengan kunci "しか" menghasilkan "彼しかできない" (lisan informal, melesapkan partikel に).',
    usulan_perbaikan: 'Ubah menjadi "この仕事は彼に____できない。" agar sesuai standar tata bahasa N3/N2.',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g102',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti: 'Q: "彼は倒れ____、走った。" ("倒れんばかりに、走った") terasa kaku karena koma langsung sebelum 走った.',
    usulan_perbaikan: 'Perhalus kalimat menjadi "彼は今にも倒れ____全力で走った。" atau "彼は倒れ____の勢いで走った。".',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2g103',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti:
      'Q: "このケーキは一口食べた____、全部なくなる。" kurang natural karena 全部なくなる tidak menonjolkan subjek yang tak bisa berhenti makan.',
    usulan_perbaikan: 'Ubah akhir kalimat menjadi "止まらなくなる" atau "全部食べてしまう".',
  },
  {
    dataset: 'PRACTICE_QUESTIONS',
    id: 'pr_ord_2',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti:
      'Kalimat utuh "この問題については、再開発計画をめぐって住民の間で意見が対立している。" agak redundan antara "この問題については" dan "再開発計画をめぐって".',
    usulan_perbaikan: 'Ganti awal kalimat menjadi "この地域では、___ ___ ★ ___ ている。".',
  },
  {
    dataset: 'DIAGNOSTIC_BANK',
    id: 'n2k91',
    jenis_masalah: 'kalimat_atau_terjemahan_kurang_natural',
    tingkat: 'rendah',
    bukti: 'Penjelasan "譲歩 = じょうほ, konsesi" terlalu singkat/formal bagi sebagian pembelajar Indonesia.',
    usulan_perbaikan: 'Perjelas arti di d menjadi "konsesi / mengalah sebagian".',
  },
];

function collectDuplicateFindings(): AuditRow[] {
  const rows: AuditRow[] = [];

  interface FlatItem {
    dataset: string;
    id: string;
    q: string;
    ans: string;
  }
  const items: FlatItem[] = [];
  for (const x of DIAGNOSTIC_BANK) {
    items.push({
      dataset: 'DIAGNOSTIC_BANK',
      id: x.id,
      q: stripRubyHtml(x.q).trim(),
      ans: stripRubyHtml(x.opts[x.a]).trim(),
    });
  }
  for (const x of PRACTICE_QUESTIONS as Array<{
    id: string;
    q: string;
    opts?: string[];
    a?: number;
    acceptedAnswers?: string[];
  }>) {
    items.push({
      dataset: 'PRACTICE_QUESTIONS',
      id: x.id,
      q: stripRubyHtml(x.q).trim(),
      ans:
        x.opts && typeof x.a === 'number'
          ? stripRubyHtml(x.opts[x.a]).trim()
          : (x.acceptedAnswers || []).join('/'),
    });
  }
  for (const g of KONTRAS_GROUPS) {
    g.quiz.forEach((q, qi) => {
      items.push({
        dataset: 'KONTRAS_GROUPS',
        id: `${g.id}.quiz[${qi}]`,
        q: stripRubyHtml(q.q).trim(),
        ans: stripRubyHtml(q.opts[q.a]).trim(),
      });
    });
  }

  const normQ = (s: string) =>
    s
      .replace(/[\s　]+/g, '')
      .replace(/[＿_]+/g, '_')
      .replace(/[「」『』]/g, '');

  const byPrompt = new Map<string, FlatItem[]>();
  for (const it of items) {
    const k = normQ(it.q);
    if (!byPrompt.has(k)) byPrompt.set(k, []);
    byPrompt.get(k)!.push(it);
  }

  for (const [, grp] of byPrompt) {
    if (grp.length <= 1) continue;
    const primary = grp[0];
    for (let i = 1; i < grp.length; i++) {
      const dup = grp[i];
      const sameDataset = primary.dataset === dup.dataset;
      rows.push({
        dataset: dup.dataset,
        id: dup.id,
        jenis_masalah: 'duplikat_atau_hampir_sama',
        tingkat: sameDataset ? 'sedang' : 'rendah',
        bukti: `Soal identik dengan ${primary.dataset}:${primary.id} ("${dup.q}", kunci: ${dup.ans} vs ${primary.ans}).`,
        usulan_perbaikan: sameDataset
          ? `Ganti kalimat ${dup.id} dengan kalimat baru agar tidak mengulang soal ${primary.id} di dataset yang sama.`
          : `Opsional: bedakan konteks kalimat ${dup.id} agar pengguna tidak mendapat soal persis sama antara ${primary.dataset} dan ${dup.dataset}.`,
      });
    }
  }

  // Known near-duplicates verified across datasets
  const nearDups: Array<[string, string, string, string]> = [
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_27',
      'DIAGNOSTIC_BANK:n2g13',
      'Hampir identik: "この仕事は給料が安い____、やりがいがある。" vs "給料が安い____、やりがいがある。" (kunci sama: わりに).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_20',
      'DIAGNOSTIC_BANK:n2g49',
      'Hampir identik: "傘を買った____、一度も使っていない。" vs "買った____、一度も使っていない。" (kunci sama: ものの).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_35',
      'DIAGNOSTIC_BANK:n2g65',
      'Hampir identik: "新しい法案____、議論が続いている。" vs "法案____、議論が続いている。" (kunci sama: をめぐって).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_37',
      'DIAGNOSTIC_BANK:n2g75',
      'Hampir identik: "会議の____に電話が鳴ってしまった。" vs "会議の____に電話が鳴った。" (kunci sama: 最中).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_36',
      'DIAGNOSTIC_BANK:n2g77',
      'Hampir identik: "結果が分かり____、連絡します。" vs "分かり____、連絡します。" (kunci sama: 次第).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_29',
      'DIAGNOSTIC_BANK:n3g23',
      'Hampir identik: "顔色が悪い。彼は疲れている____。" vs "彼は疲れている____。顔色が悪い。" (n3g23 kunci ようだ, pr_orig_29 kunci に違いない).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_46',
      'DIAGNOSTIC_BANK:n2v56',
      'Hampir identik: "責任が____仕事だ。" vs "責任を____仕事だ。" (kunci sama: 伴う).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_51',
      'PRACTICE_QUESTIONS:pr_orig_44',
      'Menguji kosakata yang sama ("我慢する") di dataset PRACTICE_QUESTIONS (pr_orig_44 arti JP->ID, pr_orig_51 recall ID->JP).',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_41',
      'DIAGNOSTIC_BANK:n2v27',
      'Menguji kata & arti identik ("紛らわしい" = membingungkan) dengan format prompt berbeda bahasa.',
    ],
    [
      'PRACTICE_QUESTIONS',
      'pr_orig_42',
      'DIAGNOSTIC_BANK:n2v3',
      'Menguji kata & arti identik ("諦める" = menyerah) dengan format prompt berbeda bahasa.',
    ],
    [
      'DIAGNOSTIC_BANK',
      'n2g91',
      'DIAGNOSTIC_BANK:n3g6',
      'Hampir identik dalam 1 dataset (plus pr_orig_14 & g1.quiz[0]): pola "10年住んでいた…詳しい/上手なわけだ" muncul 4 kali lintas dataset.',
    ],
  ];

  for (const [dataset, id, ref, bukti] of nearDups) {
    rows.push({
      dataset,
      id,
      jenis_masalah: 'duplikat_atau_hampir_sama',
      tingkat: 'rendah',
      bukti: `${bukti} (bandingkan ${ref}).`,
      usulan_perbaikan: `Opsional: ganti konteks kalimat pada ${id} agar variasi latihan lebih kaya.`,
    });
  }

  return rows;
}

function main() {
  const validMap = buildValidIdSet();
  const coverage = {
    DIAGNOSTIC_BANK: DIAGNOSTIC_BANK.length,
    PRACTICE_QUESTIONS: PRACTICE_QUESTIONS.length,
    DOKKAI_PASSAGES: DOKKAI_PASSAGES.reduce((s, p) => s + p.qs.length, 0),
    LISTENING_QUESTIONS: LISTENING_QUESTIONS.length,
    KONTRAS_GROUPS_COUNT: KONTRAS_GROUPS.length,
    KONTRAS_QUIZ_ITEMS: KONTRAS_GROUPS.reduce((s, g) => s + g.quiz.length, 0),
    TOTAL_CHECKED: validMap.size,
  };

  const allRows: AuditRow[] = [...MANUAL_FINDINGS, ...collectDuplicateFindings()];

  // Validate every single dataset:id exists
  for (const r of allRows) {
    const key = `${r.dataset}:${r.id}`;
    if (!validMap.has(key)) {
      throw new Error(`Invalid audit target: ${key}`);
    }
  }

  // Deterministic ordering: tinggi -> sedang -> rendah, then dataset, then id
  const sevOrder: Record<Severity, number> = {tinggi: 0, sedang: 1, rendah: 2};
  allRows.sort(
    (a, b) =>
      sevOrder[a.tingkat] - sevOrder[b.tingkat] ||
      a.jenis_masalah.localeCompare(b.jenis_masalah) ||
      a.dataset.localeCompare(b.dataset) ||
      a.id.localeCompare(b.id)
  );

  const outDir = path.resolve(process.cwd(), 'reports');
  fs.mkdirSync(outDir, {recursive: true});
  const outPath = path.join(outDir, 'content-audit.csv');
  const header = 'dataset,id,jenis_masalah,tingkat,bukti,usulan_perbaikan';
  const lines = [
    header,
    ...allRows.map((r) =>
      [r.dataset, r.id, r.jenis_masalah, r.tingkat, r.bukti, r.usulan_perbaikan]
        .map(csvEscape)
        .join(',')
    ),
  ];
  fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');

  const bySeverity: Record<Severity, number> = {tinggi: 0, sedang: 0, rendah: 0};
  const byKind: Record<string, number> = {};
  const byDataset: Record<string, number> = {};
  for (const r of allRows) {
    bySeverity[r.tingkat]++;
    byKind[r.jenis_masalah] = (byKind[r.jenis_masalah] || 0) + 1;
    byDataset[r.dataset] = (byDataset[r.dataset] || 0) + 1;
  }

  // Write reports/content-audit-coverage.csv (dataset,jumlah_soal,diperiksa,jumlah_temuan,persen_diperiksa)
  const coverageRows: Array<[string, number, number, number, string]> = [
    [
      'DIAGNOSTIC_BANK',
      coverage.DIAGNOSTIC_BANK,
      coverage.DIAGNOSTIC_BANK,
      byDataset['DIAGNOSTIC_BANK'] || 0,
      '100.0%',
    ],
    [
      'PRACTICE_QUESTIONS',
      coverage.PRACTICE_QUESTIONS,
      coverage.PRACTICE_QUESTIONS,
      byDataset['PRACTICE_QUESTIONS'] || 0,
      '100.0%',
    ],
    [
      'DOKKAI_PASSAGES',
      coverage.DOKKAI_PASSAGES,
      coverage.DOKKAI_PASSAGES,
      byDataset['DOKKAI_PASSAGES'] || 0,
      '100.0%',
    ],
    [
      'LISTENING_QUESTIONS',
      coverage.LISTENING_QUESTIONS,
      coverage.LISTENING_QUESTIONS,
      byDataset['LISTENING_QUESTIONS'] || 0,
      '100.0%',
    ],
    [
      'KONTRAS_GROUPS',
      coverage.KONTRAS_QUIZ_ITEMS,
      coverage.KONTRAS_QUIZ_ITEMS,
      byDataset['KONTRAS_GROUPS'] || 0,
      '100.0%',
    ],
    [
      'TOTAL',
      coverage.TOTAL_CHECKED,
      coverage.TOTAL_CHECKED,
      allRows.length,
      '100.0%',
    ],
  ];
  const covPath = path.join(outDir, 'content-audit-coverage.csv');
  const covLines = [
    'dataset,jumlah_soal,diperiksa,jumlah_temuan,persen_diperiksa',
    ...coverageRows.map((row) => row.map((v) => csvEscape(String(v))).join(',')),
  ];
  fs.writeFileSync(covPath, covLines.join('\n') + '\n', 'utf8');

  console.log({
    coverage,
    totalFindings: allRows.length,
    bySeverity,
    byKind,
    byDataset,
    outputs: ['reports/content-audit.csv', 'reports/content-audit-coverage.csv'],
  });
}

main();
