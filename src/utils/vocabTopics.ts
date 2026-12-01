import type {VocabTopic} from '../types';

export interface VocabTopicMeta {
  id: VocabTopic;
  label: string;
  shortLabel: string;
}

export const VOCAB_TOPICS: VocabTopicMeta[] = [
  {id: 'bisnis', label: 'Bisnis, Kerja & Keigo', shortLabel: 'Bisnis & Kerja'},
  {id: 'berita', label: 'Berita, Ekonomi & Politik', shortLabel: 'Berita & Ekonomi'},
  {id: 'sains', label: 'Sains, Alam & Lingkungan', shortLabel: 'Sains & Alam'},
  {id: 'akademik', label: 'Akademik, Logika & Opini', shortLabel: 'Akademik'},
  {id: 'emosi', label: 'Emosi, Sikap & Relasi', shortLabel: 'Emosi & Relasi'},
  {id: 'harian', label: 'Kehidupan Sehari-hari & Aksi', shortLabel: 'Sehari-hari'},
];

const TOPIC_PATTERNS: {topic: VocabTopic; re: RegExp}[] = [
  {
    topic: 'bisnis',
    re: /(会社|社員|業務|会議|取引|契約|営業|就職|転職|昇進|出勤|残業|上司|部下|担当|企画|提案|報告|連絡|相談|依頼|承認|採用|面接|給料|報酬|顧客|業界|企業|経営|職場|出張|退職|勤務|研修|人事|経理|部署|受付|書類|提出|kantor|perusahaan|bisnis|kerja|rapat|kontrak|gaji|klien|atasan|bawahan|karyawan|keigo|hormat|wawancara|proyek|laporan|lamaran)/i,
  },
  {
    topic: 'berita',
    re: /(経済|政治|選挙|政府|法律|制度|社会|税金|景気|物価|貿易|国際|外交|政策|予算|議会|規制|犯罪|事件|事故|報道|世論|住民|市民|福祉|年金|雇用|格差|人口|少子|高齢|都市|地方|交通|金融|投資|株式|銀行|財政|輸出|輸入|ekonomi|politik|hukum|pemerintah|pajak|pemilu|berita|masyarakat|negara|warga|kejahatan|kecelakaan|kebijakan|inflasi|bank|pasar|perdagangan|investasi)/i,
  },
  {
    topic: 'sains',
    re: /(環境|自然|地球|温暖|気候|災害|地震|台風|天気|森林|海洋|動物|植物|資源|エネルギー|電力|技術|科学|実験|研究|発見|発明|医療|病気|健康|症状|治療|予防|栄養|細胞|遺伝子|宇宙|化学|物理|装置|機械|電子|通信|人工|データ|lingkungan|alam|iklim|cuaca|gempa|bencana|energi|teknologi|sains|penelitian|eksperimen|medis|penyakit|kesehatan|obat|bumi|hutan|hewan|tumbuhan|mesin|data|digital)/i,
  },
  {
    topic: 'akademik',
    re: /(論理|理由|原因|結果|影響|関係|比較|分析|評価|判断|基準|根拠|仮説|証明|説明|主張|意見|視点|観点|本質|傾向|特徴|構造|概念|定義|目的|方針|課題|問題|解決|改善|工夫|検討|調査|統計|資料|論文|教育|学習|知識|理解|記憶|思考|抽象|具体|矛盾|共通|相違|logika|alasan|sebab|akibat|dampak|analisis|evaluasi|kesimpulan|pendapat|argumen|teori|konsep|tujuan|masalah|solusi|survei|statistik|pendidikan|belajar|pengetahuan|bukti|metode|prinsip)/i,
  },
  {
    topic: 'emosi',
    re: /(気持|感情|心|不安|心配|安心|感動|感謝|尊敬|信頼|期待|失望|後悔|反省|我慢|遠慮|緊張|興奮|満足|不満|怒り|悲し|嬉し|楽し|寂し|恥|誇り|同情|共感|嫉妬|愛|友情|性格|態度|礼儀|親切|誠実|正直|素直|頑固|積極|消極|perasaan|emosi|khawatir|tenang|terharu|syukur|hormat|percaya|harapan|kecewa|menyesal|sabar|gugup|puas|marah|sedih|senang|malu|bangga|simpati|sifat|sikap|ramah|jujur|sopan|teman|keluarga|hubungan)/i,
  },
];

/**
 * Deterministically classifies a JLPT vocabulary entry into one of 6 exam themes
 * based on Japanese headword, Indonesian meaning, and example context.
 */
export function classifyVocabTopic(item: {
  k: string;
  m: string;
  ex?: string;
  exi?: string;
}): VocabTopic {
  const haystack = `${item.k} ${item.m} ${item.ex ?? ''} ${item.exi ?? ''}`;
  for (const rule of TOPIC_PATTERNS) {
    if (rule.re.test(haystack)) {
      return rule.topic;
    }
  }
  return 'harian';
}
