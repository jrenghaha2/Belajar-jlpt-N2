import fs from 'node:fs';
import path from 'node:path';

interface AppliedRow {
  dataset: string;
  id: string;
  sebelum: string;
  sesudah: string;
  alasan: string;
}

function csvEscape(v: string): string {
  return `"${String(v).replace(/"/g, '""')}"`;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

const ROOT = process.cwd();
const applied: AppliedRow[] = [];
let filesChanged = 0;

// 1. DIAGNOSTIC_BANK (17 high items)
const diagPath = path.resolve(ROOT, 'src/data/diagnosticData.json');
const diagRaw = fs.readFileSync(diagPath, 'utf8');
const diagData = JSON.parse(diagRaw) as Array<{
  id: string;
  q: string;
  opts: string[];
  a: number;
  d: string;
}>;
const diagById = new Map(diagData.map((x) => [x.id, x]));

interface DiagPatch {
  id: string;
  q?: string;
  opts?: string[];
  d?: string;
  sebelum: string;
  sesudah: string;
  alasan: string;
}

const DIAG_PATCHES: DiagPatch[] = [
  {
    id: 'n2g11',
    opts: ['どころか', 'わけではない', 'はずだ', 'わけがない'],
    sebelum: 'opts[2]="ものか"',
    sesudah: 'opts[2]="はずだ"',
    alasan: 'Menghapus jawaban kedua yang juga sah (読めるものか) agar hanya わけがない yang benar.',
  },
  {
    id: 'n2g69',
    q: '<ruby>彼<rt>かれ</rt></ruby>に<ruby>大役<rt>たいやく</rt></ruby>は<ruby>無理<rt>むり</rt></ruby>だ。まだ<ruby>新人<rt>しんじん</rt></ruby>____。',
    sebelum: 'q="彼は新人____。"',
    sesudah: 'q="彼に大役は無理だ。まだ新人____。"',
    alasan: 'Menambahkan konteks pembanding agar hanya にすぎない yang cocok dan に違いない gugur.',
  },
  {
    id: 'n2g71',
    opts: ['にほかならない', 'にすぎない', 'どころではない', 'わけがない'],
    sebelum: 'opts[2]="に違いない"',
    sesudah: 'opts[2]="どころではない"',
    alasan: 'Mengganti pengecoh に違いない yang ikut benar pada konteks hasil usaha.',
  },
  {
    id: 'n2g75',
    opts: ['ばかり', '<ruby>以来<rt>いらい</rt></ruby>', '<ruby>次第<rt>しだい</rt></ruby>', '<ruby>最中<rt>さいちゅう</rt></ruby>'],
    sebelum: 'opts[0]="途中"',
    sesudah: 'opts[0]="ばかり"',
    alasan: 'Mengganti 途中 yang sama-sama natural dengan 最中 pada kalimat 会議の____に電話が鳴った.',
  },
  {
    id: 'n2g81',
    q: '<ruby>彼女<rt>かのじょ</rt></ruby>は<ruby>歌<rt>うた</rt></ruby>が<ruby>下手<rt>へた</rt></ruby>な____。ただ<ruby>人前<rt>ひとまえ</rt></ruby>で<ruby>緊張<rt>きんちょう</rt></ruby>するだけだ。',
    d: 'Sangkal sebagian (bukan berarti tidak bisa menyanyi, hanya gugup di depan umum) → わけではない.',
    sebelum: 'q="彼女は歌が下手な____。実はとても上手だ。"',
    sesudah: 'q="彼女は歌が下手な____。ただ人前で緊張するだけだ。" + d diselaraskan',
    alasan: 'Menjadikan klausa kedua sangkalan sebagian sejati sehingga hanya わけではない yang tepat (bukan わけがない/はずがない).',
  },
  {
    id: 'n2v28',
    opts: ['tergesa-gesa, sibuk', 'panik', 'tenang sekali', 'membosankan'],
    sebelum: 'opts[2]="sibuk sekali", opts[3]="terburu-buru"',
    sesudah: 'opts[2]="tenang sekali", opts[3]="membosankan"',
    alasan: 'Menghapus pengecoh bersinonim langsung dengan kunci "tergesa-gesa, sibuk".',
  },
  {
    id: 'n2v35',
    opts: ['penyesalan', 'introspeksi', 'meditasi', 'perdebatan'],
    sebelum: 'opts[3]="evaluasi diri"',
    sesudah: 'opts[3]="perdebatan"',
    alasan: 'Mengganti sinonim langsung "evaluasi diri" agar hanya "introspeksi" yang benar.',
  },
  {
    id: 'n2v51',
    opts: ['<ruby>拒否<rt>きょひ</rt></ruby>', '<ruby>熱中<rt>ねっちゅう</rt></ruby>', '<ruby>遠慮<rt>えんりょ</rt></ruby>', '<ruby>我慢<rt>がまん</rt></ruby>'],
    sebelum: 'opts[0]="没頭"',
    sesudah: 'opts[0]="拒否"',
    alasan: 'Mengganti 没頭 yang bersinonim sangat dekat dengan 熱中.',
  },
  {
    id: 'n2v65',
    q: '<ruby>時間<rt>じかん</rt></ruby>はまだ<ruby>十分<rt>じゅうぶん</rt></ruby>あるから、____<ruby>必要<rt>ひつよう</rt></ruby>はない。',
    sebelum: 'q="____必要はない。"',
    sesudah: 'q="時間はまだ十分あるから、____必要はない。"',
    alasan: 'Menambahkan konteks waktu agar hanya 焦る (panik) yang cocok dan 誇る gugur.',
  },
  {
    id: 'n3g18',
    opts: ['にわたって', 'に<ruby>関<rt>かん</rt></ruby>して', 'に<ruby>沿<rt>そ</rt></ruby>って', 'に<ruby>応<rt>おう</rt></ruby>じて'],
    sebelum: 'opts[0]="に対して"',
    sesudah: 'opts[0]="にわたって"',
    alasan: 'Mengganti に対して yang sama-sama gramatikal pada その問題____意見を聞かせてください.',
  },
  {
    id: 'n3g30',
    q: 'まだ<ruby>字<rt>じ</rt></ruby>が<ruby>読<rt>よ</rt></ruby>めない<ruby>幼<rt>おさな</rt></ruby>い<ruby>弟<rt>おとうと</rt></ruby>に<ruby>本<rt>ほん</rt></ruby>を<ruby>読<rt>よ</rt></ruby>んで____。',
    sebelum: 'q="弟に本を読んで____。"',
    sesudah: 'q="まだ字が読めない幼い弟に本を読んで____。"',
    alasan: 'Memperjelas adik belum bisa membaca agar hanya あげた yang masuk akal dan もらった gugur.',
  },
  {
    id: 'n3g37',
    opts: ['くらいなのに', 'ばかりなのに', 'ほどなのに', 'だけなのに'],
    sebelum: 'opts[3]="ところなのに"',
    sesudah: 'opts[3]="だけなのに"',
    alasan: 'Mengganti ところなのに yang juga sah setelah さっき昼ご飯を食べた.',
  },
  {
    id: 'n3v34',
    opts: ['memindahkan rumah', 'menyimpan', 'mengirim', 'mengangkut'],
    sebelum: 'opts[1]="membawa"',
    sesudah: 'opts[1]="menyimpan"',
    alasan: 'Mengganti "membawa" yang bersinonim dengan kunci "mengangkut" untuk 運ぶ.',
  },
  {
    id: 'n3v37',
    opts: ['terlambat', 'panik', 'menunggu', 'buru-buru'],
    sebelum: 'opts[2]="tergesa"',
    sesudah: 'opts[2]="menunggu"',
    alasan: 'Mengganti "tergesa" yang bersinonim persis dengan kunci "buru-buru" untuk 急ぐ.',
  },
  {
    id: 'n3v39',
    opts: ['berlari', 'hilang', 'pusing', 'bingung, tersesat'],
    sebelum: 'opts[0]="ragu"',
    sesudah: 'opts[0]="berlari"',
    alasan: 'Mengganti "ragu" yang juga arti kamus sah untuk 迷う.',
  },
  {
    id: 'n3v48',
    opts: ['sepi', 'berisik', 'ramai', 'padat'],
    sebelum: 'opts[0]="cerewet"',
    sesudah: 'opts[0]="sepi"',
    alasan: 'Mengganti "cerewet" yang juga arti kamus sah untuk うるさい.',
  },
  {
    id: 'n3v58',
    opts: [
      '<ruby>困<rt>こま</rt></ruby>って',
      '<ruby>飽<rt>あ</rt></ruby>きて',
      '<ruby>悩<rt>なや</rt></ruby>んで',
      '<ruby>慣<rt>な</rt></ruby>れて',
    ],
    sebelum: 'opts=["困り","飽き","悩み","慣れ"] (tidak gramatikal dengan きた)',
    sesudah: 'opts=["困って","飽きて","悩んで","慣れて"]',
    alasan: 'Mengubah opsi ke bentuk-て agar membentuk 新しい環境にだんだん慣れてきた yang gramatikal.',
  },
];

for (const patch of DIAG_PATCHES) {
  const item = diagById.get(patch.id);
  if (!item) throw new Error(`Missing diagnostic item ${patch.id}`);
  if (patch.q !== undefined) item.q = patch.q;
  if (patch.opts !== undefined) item.opts = patch.opts;
  if (patch.d !== undefined) item.d = patch.d;
  applied.push({
    dataset: 'DIAGNOSTIC_BANK',
    id: patch.id,
    sebelum: patch.sebelum,
    sesudah: patch.sesudah,
    alasan: patch.alasan,
  });
}

const newDiagRaw = JSON.stringify(diagData);
if (newDiagRaw !== diagRaw) {
  fs.writeFileSync(diagPath, newDiagRaw, 'utf8');
  filesChanged++;
}

// 2. KONTRAS_GROUPS (5 questions / 6 high rows)
const kontrasPath = path.resolve(ROOT, 'src/data/kontrasData.json');
const kontrasRaw = fs.readFileSync(kontrasPath, 'utf8');
const kontrasData = JSON.parse(kontrasRaw) as Array<{
  id: string;
  qs: Array<{q: string; opts: string[]; a: number; d: string; tags: string[]}>;
}>;
const kontrasById = new Map(kontrasData.map((g) => [g.id, g]));

// g2.quiz[0]
{
  const q = kontrasById.get('g2')!.qs[0];
  q.opts = ['わけだ', 'わけがない', 'ものか', 'はずだ'];
  applied.push({
    dataset: 'KONTRAS_GROUPS',
    id: 'g2.quiz[0]',
    sebelum: 'opts[0]="に違いない"',
    sesudah: 'opts[0]="わけだ"',
    alasan: 'Menghapus jawaban kedua yang juga sah (今日も来るに違いない) agar hanya はずだ yang tepat.',
  });
}
// g3.quiz[0]
{
  const q = kontrasById.get('g3')!.qs[0];
  q.q = '<ruby>電車<rt>でんしゃ</rt></ruby>の<ruby>遅<rt>おく</rt></ruby>れの____、<ruby>会議<rt>かいぎ</rt></ruby>に<ruby>間<rt>ま</rt></ruby>に<ruby>合<rt>あ</rt></ruby>わなかった。';
  q.opts = ['から', 'おかげで', 'せいで', 'ので'];
  applied.push({
    dataset: 'KONTRAS_GROUPS',
    id: 'g3.quiz[0]',
    sebelum: 'q="電車が遅れた____、会議に間に合わなかった。", opts=["から","ため","せいで","ので"]',
    sesudah: 'q="電車の遅れの____、会議に間に合わなかった。", opts=["から","おかげで","せいで","ので"]',
    alasan: 'Mengubah ke pola nomina+の dan mengganti ため→おかげで agar hanya せいで yang sah.',
  });
}
// g6.quiz[0]
{
  const q = kontrasById.get('g6')!.qs[0];
  q.q = '<ruby>彼女<rt>かのじょ</rt></ruby>は<ruby>歌<rt>うた</rt></ruby>が<ruby>下手<rt>へた</rt></ruby>な____。ただ<ruby>今日<rt>きょう</rt></ruby>は<ruby>喉<rt>のど</rt></ruby>の<ruby>調子<rt>ちょうし</rt></ruby>が<ruby>悪<rt>わる</rt></ruby>いだけだ。';
  q.d = 'Sangkal sebagian (bukan berarti tidak bisa menyanyi, hanya tenggorokan sedang kurang baik) → 〜わけではない.';
  applied.push({
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[0]',
    sebelum: 'q="彼女は歌が下手な____。実はとても上手だ。"',
    sesudah: 'q="彼女は歌が下手な____。ただ今日は喉の調子が悪いだけだ。" + d diselaraskan',
    alasan: 'Menjadikan klausa kedua sangkalan sebagian murni agar わけがない/はずがない gugur.',
  });
}
// g6.quiz[1] (covers both kunci_salah_atau_multi_jawaban AND penjelasan_tidak_konsisten)
{
  const q = kontrasById.get('g6')!.qs[1];
  q.q = '<ruby>忙<rt>いそが</rt></ruby>しくて、<ruby>旅行<rt>りょこう</rt></ruby>____、<ruby>休<rt>やす</rt></ruby>む<ruby>時間<rt>じかん</rt></ruby>すらない。';
  q.d = '"Jangankan traveling, waktu istirahat saja tidak ada" → 〜どころか (diikuti klausa pembanding).';
  applied.push({
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[1]',
    sebelum: 'q="忙しくて、旅行____。仕事が山積みだ。", d="\\"Jangankan traveling…\\" → 〜どころか."',
    sesudah: 'q="忙しくて、旅行____、休む時間すらない。", d diselaraskan',
    alasan: 'Mengubah ke kalimat dua klausa agar kunci どころか (indeks a=0 tetap) gramatikal dan konsisten dengan penjelasan.',
  });
}
// g6.quiz[2]
{
  const q = kontrasById.get('g6')!.qs[2];
  q.opts = ['わけだ', 'わけがない', 'わけではない', 'どころか'];
  applied.push({
    dataset: 'KONTRAS_GROUPS',
    id: 'g6.quiz[2]',
    sebelum: 'opts[0]="ものか"',
    sesudah: 'opts[0]="わけだ"',
    alasan: 'Mengganti ものか yang ikut benar agar hanya わけがない yang tepat.',
  });
}

const newKontrasRaw = JSON.stringify(kontrasData);
if (newKontrasRaw !== kontrasRaw) {
  fs.writeFileSync(kontrasPath, newKontrasRaw, 'utf8');
  filesChanged++;
}

// 3. PRACTICE_QUESTIONS (5 items in practiceOrigData.json + 2 items in practice.ts)
const pracOrigPath = path.resolve(ROOT, 'src/data/practiceOrigData.json');
const pracOrigRaw = fs.readFileSync(pracOrigPath, 'utf8');
const pracOrigData = JSON.parse(pracOrigRaw) as Array<{
  q: string;
  opts?: string[];
  a?: number;
  answers?: string[];
  hint?: string;
  cat: string;
  type: string;
  d: string;
  tags?: string[];
}>;

// pr_orig_2 (index 1)
pracOrigData[1].opts = ['くらい', 'ばかり', 'だけ', 'ほど'];
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_orig_2',
  sebelum: 'opts[2]="ところ"',
  sesudah: 'opts[2]="だけ"',
  alasan: 'Mengganti ところ yang juga sah setelah さっきご飯を食べた.',
});

// pr_orig_15 (index 14)
pracOrigData[14].q = '<ruby>裏切<rt>うらぎ</rt></ruby>りを<ruby>続<rt>つづ</rt></ruby>ける<ruby>彼<rt>かれ</rt></ruby>の<ruby>行動<rt>こうどう</rt></ruby>は<ruby>到底<rt>とうてい</rt></ruby><ruby>理解<rt>りかい</rt></ruby>し____。';
pracOrigData[14].opts = ['がちだ', 'かける', 'がたい', 'かねない'];
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_orig_15',
  sebelum: 'q="彼の行動は理解し____。", opts=["にくい","づらい","がたい","かねない"]',
  sesudah: 'q="裏切りを続ける彼の行動は到底理解し____。", opts=["がちだ","かける","がたい","かねない"]',
  alasan: 'Memperkuat konteks batin/ekstrem dan mengganti にくい/づらい agar hanya がたい yang tepat.',
});

// pr_orig_35 (index 34)
pracOrigData[34].opts = ['にとって', 'にわたって', 'をめぐって', 'に<ruby>対<rt>たい</rt></ruby>して'];
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_orig_35',
  sebelum: 'opts[1]="について"',
  sesudah: 'opts[1]="にわたって"',
  alasan: 'Mengganti について yang sama-sama natural di 新しい法案____、議論が続いている.',
});

// pr_orig_37 (index 36)
pracOrigData[36].opts = ['<ruby>最中<rt>さいちゅう</rt></ruby>', '<ruby>以来<rt>いらい</rt></ruby>', 'ばかり', '<ruby>次第<rt>しだい</rt></ruby>'];
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_orig_37',
  sebelum: 'opts[2]="途中"',
  sesudah: 'opts[2]="ばかり"',
  alasan: 'Mengganti 途中 yang sama-sama sah dengan 最中.',
});

// pr_orig_65 (index 64)
pracOrigData[64].hint = 'Di tengah puncak rapat (〜さいちゅう)';
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_orig_65',
  sebelum: 'acceptedAnswers=["最中"] tanpa kana dan tanpa hint',
  sesudah: 'acceptedAnswers=["最中","さいちゅう"] (via practice.ts) + hint spesifik',
  alasan: 'Menyelaraskan toleransi kana/kanji sesuai label dan mencegah ambiguitas dengan 途中.',
});

// pr_ord_6 & pr_ord_7 (applied directly in src/data/practice.ts)
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_ord_6',
  sebelum: 'fragments=["にもかかわらず","予定通りに","マラソン大会は","多くの参加者が集まり"], correctOrder=[0,3,2,1] (2 urutan sah)',
  sesudah: 'fragments=["にもかかわらず","していた","大会は予定通り","楽しみに"], correctOrder=[0,3,1,2]',
  alasan: 'Memecah fragmen berantai ketat agar hanya ada satu urutan gramatikal dan posisi ★ tunggal.',
});
applied.push({
  dataset: 'PRACTICE_QUESTIONS',
  id: 'pr_ord_7',
  sebelum: 'fragments=["基づいて","客観的に","原因を","分析する"], correctOrder=[0,1,2,3] (2 urutan sah & belum diacak)',
  sesudah: 'fragments=["原因を詳しく","基づいて","分析する","事故の"], correctOrder=[1,3,0,2]',
  alasan: 'Memecah fragmen berantai ketat dan mengacak posisi awal agar hanya ada satu urutan sah.',
});

const newPracOrigRaw = JSON.stringify(pracOrigData);
if (newPracOrigRaw !== pracOrigRaw) {
  fs.writeFileSync(pracOrigPath, newPracOrigRaw, 'utf8');
  filesChanged++;
}

// 4. Write reports/content-audit-applied.csv
const appliedCsvPath = path.resolve(ROOT, 'reports/content-audit-applied.csv');
const appliedHeader = 'dataset,id,sebelum,sesudah,alasan';
const appliedLines = [
  appliedHeader,
  ...applied.map((r) =>
    [r.dataset, r.id, r.sebelum, r.sesudah, r.alasan].map(csvEscape).join(',')
  ),
];
fs.writeFileSync(appliedCsvPath, appliedLines.join('\n') + '\n', 'utf8');

// 5. Update reports/content-audit.csv with status column (idempotent)
const auditCsvPath = path.resolve(ROOT, 'reports/content-audit.csv');
const auditLines = fs
  .readFileSync(auditCsvPath, 'utf8')
  .split('\n')
  .filter((l) => l.trim().length > 0);
const headerCols = parseCsvLine(auditLines[0]);
const hasStatus = headerCols[headerCols.length - 1] === 'status';
const outHeader = hasStatus ? headerCols : [...headerCols, 'status'];
const appliedKeys = new Set(applied.map((r) => `${r.dataset}:${r.id}`));

let highAppliedCount = 0;
let deferredCount = 0;
const outAuditLines = [outHeader.join(',')];
for (let i = 1; i < auditLines.length; i++) {
  const cols = parseCsvLine(auditLines[i]);
  const baseCols = hasStatus ? cols.slice(0, -1) : cols;
  const [dataset, id, , tingkat] = baseCols;
  let status = '';
  if (tingkat === 'tinggi' && appliedKeys.has(`${dataset}:${id}`)) {
    status = 'diterapkan (Fase 1: lihat reports/content-audit-applied.csv)';
    highAppliedCount++;
  } else if (tingkat === 'tinggi') {
    status = 'ditunda (memerlukan keputusan pengguna)';
    deferredCount++;
  } else {
    status = `ditunda (tingkat ${tingkat}; di luar cakupan otomatis Fase 1)`;
    deferredCount++;
  }
  outAuditLines.push([...baseCols, status].map(csvEscape).join(','));
}
fs.writeFileSync(auditCsvPath, outAuditLines.join('\n') + '\n', 'utf8');

console.log(
  JSON.stringify(
    {
      filesChanged,
      appliedEntries: applied.length,
      highAppliedRows: highAppliedCount,
      deferredRows: deferredCount,
    },
    null,
    2
  )
);
