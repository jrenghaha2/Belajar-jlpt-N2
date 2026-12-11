export type JlptLevel = 'N3' | 'N2';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface KanjiVocabItem {
  id: string;
  k: string;
  r: string;
  m: string;
  ex: string;
  exRuby: string;
  exi: string;
  lv: JlptLevel;
  dif: Difficulty;
  breakdown?: {
    c: string;
    w: [string, string, string][];
  };
  collocations?: [string, string][];
  collocationsRuby?: string[];
  reg?: string;
}

export interface KanjiCharItem {
  char: string;
  lv: JlptLevel;
  onyomi: string[];
  kunyomi: string[];
  meaning: string;
  strokes: number;
  radical: string;
  compounds: {
    word: string;
    reading: string;
    meaning: string;
  }[];
  /** Optional inline SVG path strings; authentic KanjiVG paths are lazy-loaded from kanjiStrokePaths.json */
  strokePaths?: string[];
}

export interface KotobaItem {
  id: string;
  k: string;
  r: string;
  m: string;
  ex: string;
  exRuby: string;
  exi: string;
  ex2?: string;
  ex2Ruby?: string;
  exi2?: string;
  lv: JlptLevel;
  dif: Difficulty;
  collocations?: [string, string][];
  collocationsRuby?: string[];
  syn?: string;
  reg?: string;
}

export type OnomatopoeiaCategory = 'gitaigo' | 'gijougo' | 'giongo';

export interface OnomatopoeiaItem {
  id: string;
  word: string;
  katakana: string;
  category: OnomatopoeiaCategory;
  lv: JlptLevel;
  meaning: string;
  nuance: string;
  collocations: [string, string][];
  collocationsRuby?: string[];
  ex: string;
  exRuby: string;
  exi: string;
}

export interface BunpouItem {
  id: string;
  lv: JlptLevel;
  p: string;
  pRuby?: string;
  m: string;
  d: string;
  ex: string;
  exi: string;
  ex2?: string;
  exi2?: string;
  setsu?: string;
  nua?: string;
  miss?: string;
  simi?: string;
}

export interface GrammarKontrasGroup {
  id: string;
  title: string;
  desc: string;
  items: [string, string, string][];
  quiz: {
    q: string;
    opts: string[];
    a: number;
    d: string;
  }[];
}

export interface DiagnosticQuestion {
  id: string;
  c: 'n3k' | 'n3v' | 'n3g' | 'n2k' | 'n2v' | 'n2g';
  cat: 'n3k' | 'n3v' | 'n3g' | 'n2k' | 'n2v' | 'n2g';
  lv: JlptLevel;
  diff: Difficulty;
  topic: string;
  type: string;
  q: string;
  opts: string[];
  a: number;
  d: string;
  tags?: string[];
}

export type DokkaiCategory =
  | 'Pendek'
  | 'Menengah'
  | 'Panjang'
  | 'Perbandingan'
  | 'Informasi';

export type DokkaiQuestionType =
  | 'mainidea'
  | 'detail'
  | 'infer'
  | 'alasan'
  | 'tujuan'
  | 'kata'
  | 'compare'
  | 'info';

export interface DokkaiPassage {
  id: string;
  lv: DokkaiCategory;
  kind: string;
  title: string;
  titleRuby?: string;
  /** Standard paragraphs (with <ruby> markup) */
  paras: string[];
  /** Optional second text for Perbandingan Dua Teks (Teks B) */
  parasB?: string[];
  labelA?: string;
  labelB?: string;
  /** Optional structured info rows for Pencarian Informasi */
  infoTable?: {
    headers: string[];
    rows: string[][];
  };
  qs: {
    q: string;
    type: DokkaiQuestionType;
    opts: string[];
    a: number;
    d: string;
  }[];
}

export type ListeningType =
  | 'kadai' // 課題理解
  | 'point' // ポイント理解
  | 'gaiyou' // 概要理解
  | 'sokuji'; // 即時応答

export interface DialogueLine {
  speaker: 'F' | 'M' | 'N';
  label: string;
  text: string;
  ruby: string;
}

export interface ListeningQuestion {
  id: string;
  type: ListeningType;
  typeLabel: string;
  situation: string;
  /** Relative path to pre-generated real dual-speaker MP3 under public/ (e.g. 'audio/listening/l1.mp3') */
  audioUrl?: string;
  lines: DialogueLine[];
  q: string;
  opts: string[];
  a: number;
  d: string;
  maxReplays?: number;
}

export type PracticeQuestionKind = 'mcq' | 'fill' | 'order';

export interface PracticeQuestion {
  id: string;
  kind: PracticeQuestionKind;
  cat: string;
  lv: JlptLevel;
  type: string;
  q: string;
  qRuby?: string;
  opts?: string[];
  a?: number;
  /** For fill-in-the-blank: list of valid accepted answers (kanji & kana variants) */
  acceptedAnswers?: string[];
  /** Hint shown on fill-in */
  hint?: string;
  /** For sentence-ordering: 4 fragments to order, with star position (0-3) */
  fragments?: string[];
  correctOrder?: number[];
  starPosition?: number;
  d: string;
}

export interface SrsCardState {
  id: string;
  deck: 'kanji' | 'kotoba' | 'bunpou' | 'custom' | 'error';
  reps: number;
  interval: number; // days
  ease: number; // SM-2 ease factor, default 2.5
  lapses: number;
  due: string; // YYYY-MM-DD
  lastReviewed: string; // YYYY-MM-DD
  lastRating?: SrsRating;
  /** Temporarily suspended leech card excluded from daily due queue */
  suspended?: boolean;
  /** Epoch ms timestamp of last local modification for per-card LWW merge */
  updatedAt?: number;
}

export interface SyncMeta {
  /** Per-field epoch-ms timestamps for LWW scalars/maps (e.g. 'examGoal', 'profile', 'furigana', 'reminder', 'note:<id>', 'deck:<id>') */
  fieldUpdatedAt: Record<string, number>;
  /** Epoch-ms tombstones for deleted/unmarked items (e.g. 'deck:<id>', 'note:<id>', 'mistake:<id>', 'mk:<id>', 'hk:<id>', 'mw:<id>', 'hw:<id>', 'bp:<id>') */
  tombstones: Record<string, number>;
}

export interface CustomCard {
  id: string;
  front: string;
  reading: string;
  meaning: string;
  example?: string;
  tags?: string[];
  createdAt: string;
}

export interface CustomDeck {
  id: string;
  name: string;
  description: string;
  cards: CustomCard[];
  createdAt: string;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviews: number;
  newCards: number;
  xp: number;
  quizzes: number;
}

export interface CategoryAccuracyEntry {
  date: string; // YYYY-MM-DD
  category: 'kanji' | 'kotoba' | 'bunpou' | 'dokkai' | 'listening';
  correct: number;
  total: number;
}

export interface MockExamRecord {
  id: string;
  date: string;
  mode?: 'written' | 'full';
  langScore: number; // 0-60
  readingScore: number; // 0-60
  listeningScore: number; // 0-60 (0 in written-only mode)
  totalScore: number; // 0-120 (written) or 0-180 (full)
  passed: boolean;
  durationSec: number;
  wrongCount: number;
}

export interface DiagnosticResult {
  date: string;
  totalCorrect: number;
  totalQuestions: number;
  byCategory: Record<'n3k' | 'n3v' | 'n3g' | 'n2k' | 'n2v' | 'n2g', {correct: number; total: number}>;
  weakTags: string[];
}

export interface ExamGoal {
  targetLevel: JlptLevel;
  examDate: string; // YYYY-MM-DD
  dailyCardGoal: number;
  newCardsPerDay: number;
  weeklyDaysGoal: number; // e.g., 5 days/week
  weeklyXpGoal: number; // e.g., 500 XP/week
}

export interface ReminderSettings {
  enabled: boolean;
  time: string; // HH:MM
  lastNotifiedDate?: string;
}

export type QuizModelKey = 'k2r' | 'k2m' | 'm2k' | 'r2k' | 'ex2k';
export type QuizModeChoice = 'random' | 'random5' | QuizModelKey;

export interface QuizAnswerRecord {
  no: number;
  itemId: string;
  k: string;
  r: string;
  m: string;
  model: QuizModelKey;
  prompt: string;
  correctLabel: string;
  chosenLabel: string;
  isCorrect: boolean;
}

export interface QuizSessionRecord {
  id: string;
  dataset: 'kanji' | 'kotoba' | 'bunpou';
  scopeLabel: string;
  mode: QuizModeChoice;
  correct: number;
  total: number;
  score: number;
  completedAt: string; // ISO string
  answers: QuizAnswerRecord[];
}

export interface UserProfile {
  displayName: string;
  avatarColor: string;
}

export type MistakeSource =
  | 'quiz'
  | 'dokkai'
  | 'n2-gokeisei'
  | 'n2-cloze'
  | 'n2-usage'
  | 'n2-paraphrase'
  | 'traps'
  | 'diagnostic'
  | 'mock';

export interface MistakeRecord {
  id: string;
  source: MistakeSource;
  categoryLabel: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  lastPickedIndex?: number;
  explanation: string;
  wrongCount: number;
  lastWrongAt: string; // ISO string
}

export type VocabTopic =
  | 'bisnis'
  | 'berita'
  | 'sains'
  | 'akademik'
  | 'emosi'
  | 'harian';

export interface N2GokeiseiItem {
  id: string;
  affix: string;
  affixMeaning: string;
  sentence: string;
  sentenceRuby: string;
  opts: string[];
  a: number;
  d: string;
}

export interface N2ClozeBlank {
  num: number;
  opts: string[];
  a: number;
  d: string;
}

export interface N2ClozePassage {
  id: string;
  title: string;
  topic: string;
  /** Paragraph HTML with [1], [2], ... blank markers */
  body: string;
  blanks: N2ClozeBlank[];
}

export interface N2UsageItem {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  opts: string[];
  a: number;
  d: string;
}

export interface N2ParaphraseItem {
  id: string;
  target: string;
  sentence: string;
  sentenceRuby: string;
  opts: string[];
  a: number;
  d: string;
}

export interface CompoundVerbItem {
  id: string;
  suffix: string;
  suffixMeaning: string;
  word: string;
  reading: string;
  meaning: string;
  ex: string;
  exRuby: string;
  exi: string;
}

export interface ConfusableKanjiPair {
  id: string;
  title: string;
  diffHint: string;
  chars: {
    kanji: string;
    reading: string;
    meaning: string;
    radicalHint: string;
    exampleWord: string;
    exampleReading: string;
    exampleMeaning: string;
  }[];
  quiz: {
    q: string;
    opts: string[];
    a: number;
    d: string;
  };
}

export interface AppState {
  version: 2;
  xp: number;
  streak: number;
  bestStreak: number;
  lastStudyDate: string; // YYYY-MM-DD
  /** ISO week string (e.g. 2026-W48) when weekly streak freeze was last consumed */
  lastFreezeUsedWeek: string;
  freezeCountUsed: number;
  srs: Record<string, SrsCardState>;
  /** Legacy compatibility sets kept synced with SRS for instant badges */
  masteredKanji: string[];
  hardKanji: string[];
  masteredKotoba: string[];
  hardKotoba: string[];
  learnedBunpou: string[];
  completedDokkai: string[];
  completedListening: string[];
  /** Daily activity map keyed by YYYY-MM-DD */
  activity: Record<string, DailyActivity>;
  /** Accuracy log for analytics charts */
  accuracyHistory: CategoryAccuracyEntry[];
  /** Detailed multi-model quiz session history with per-question logs */
  quizSessions: QuizSessionRecord[];
  /** Personal mock exam history */
  mockHistory: MockExamRecord[];
  /** Last diagnostic result */
  lastDiagnostic: DiagnosticResult | null;
  /** User-created custom decks */
  customDecks: CustomDeck[];
  /** Personal mnemonics & study notes keyed by card/kanji/bunpou ID */
  cardNotes: Record<string, string>;
  /** Automatic mistake bank collecting wrong answers for targeted re-practice */
  mistakeBank: MistakeRecord[];
  /** Exam target and auto-plan settings */
  examGoal: ExamGoal;
  /** Study reminder preferences */
  reminder: ReminderSettings;
  /** Furigana display preferences */
  furigana: {
    flashcards: boolean;
    examples: boolean;
    dokkai: boolean;
    quiz: boolean;
  };
  /** Local learner profile */
  profile: UserProfile;
  /** Personal records */
  records: {
    bestDailyReviews: number;
    bestMockScore: number;
    bestQuizAccuracy: number;
    totalSessions: number;
  };
  /** Per-field LWW timestamps and tombstones for conflict-free multi-device sync */
  syncMeta?: SyncMeta;
}

export type MainTab = 'home' | 'learn' | 'practice' | 'analytics';
export type LearnSubTab =
  | 'srs'
  | 'kanji-char'
  | 'vocab-list'
  | 'onomatopoeia'
  | 'traps'
  | 'bunpou'
  | 'kontras'
  | 'custom-decks';
export type PracticeSubTab =
  | 'quiz'
  | 'n2-formats'
  | 'dokkai'
  | 'listening'
  | 'mock'
  | 'mistakes'
  | 'drills'
  | 'diagnostic';
