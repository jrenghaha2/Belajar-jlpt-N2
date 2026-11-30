import type {QuizModeChoice, QuizModelKey, QuizSessionRecord} from '../types';
import {shuffleArray} from './shuffle';

export interface QuizVocabEntry {
  id: string;
  k: string; // Kanji / word / pattern
  r: string; // Reading / connection
  m: string; // Indonesian meaning
  ex: string; // Plain example sentence
  exRuby?: string; // Example sentence with ruby
  exi: string; // Indonesian example translation
  lv?: string;
  dif?: string;
}

export interface QuizModelMeta {
  key: QuizModelKey;
  short: string;
  label: string;
  prompt: string;
}

export const QUIZ_MODELS: Record<QuizModelKey, QuizModelMeta> = {
  k2r: {
    key: 'k2r',
    short: '漢→あ',
    label: 'Kanji → Hiragana',
    prompt: 'Pilih cara baca (hiragana) yang benar untuk:',
  },
  k2m: {
    key: 'k2m',
    short: '漢→ID',
    label: 'Kanji → Arti',
    prompt: 'Pilih arti yang tepat untuk:',
  },
  m2k: {
    key: 'm2k',
    short: 'ID→漢',
    label: 'Arti → Kanji',
    prompt: 'Pilih kosakata kanji yang artinya:',
  },
  r2k: {
    key: 'r2k',
    short: 'あ→漢',
    label: 'Hiragana → Kanji',
    prompt: 'Pilih kanji yang dibaca:',
  },
  ex2k: {
    key: 'ex2k',
    short: '📖→漢',
    label: 'Kalimat → Kanji',
    prompt: 'Kosakata mana yang paling tepat melengkapi kalimat ini?',
  },
};

export const QUIZ_MODE_CHOICES: {
  key: QuizModeChoice;
  short: string;
  label: string;
  fullWidth?: boolean;
}[] = [
  {key: 'random', short: '4 Model', label: 'Acak 4 Model Dasar (漢→あ · 漢→ID · ID→漢 · あ→漢)', fullWidth: true},
  {key: 'random5', short: '5 Model', label: 'Acak Semua 5 Model (termasuk 📖→漢 Kalimat)', fullWidth: true},
  {key: 'k2r', short: '漢→あ', label: 'Kanji → Hiragana'},
  {key: 'k2m', short: '漢→ID', label: 'Kanji → Arti'},
  {key: 'm2k', short: 'ID→漢', label: 'Arti → Kanji'},
  {key: 'r2k', short: 'あ→漢', label: 'Hiragana → Kanji'},
  {key: 'ex2k', short: '📖→漢', label: 'Contoh Kalimat → Kanji (Cloze)', fullWidth: true},
];

export const QUIZ_PRESET_COUNTS = [10, 20, 30, 50] as const;

export function getActiveModelsForChoice(choice: QuizModeChoice, isBunpou = false): QuizModelKey[] {
  if (isBunpou) {
    // Bunpou has pattern -> meaning, meaning -> pattern, and sentence cloze
    if (choice === 'k2m' || choice === 'm2k' || choice === 'ex2k') return [choice];
    if (choice === 'random') return ['k2m', 'm2k'];
    if (choice === 'random5') return ['k2m', 'm2k', 'ex2k'];
    return ['k2m', 'm2k'];
  }
  if (choice === 'random') return ['k2r', 'k2m', 'm2k', 'r2k'];
  if (choice === 'random5') return ['k2r', 'k2m', 'm2k', 'r2k', 'ex2k'];
  return [choice];
}

function stripHtmlTags(s: string): string {
  return s.replace(/<rt>.*?<\/rt>/g, '').replace(/<[^>]+>/g, '');
}

/**
 * Checks whether an item's example sentence can form a clean cloze blank for `ex2k`.
 */
export function buildClozeSentence(item: QuizVocabEntry): {sentence: string; matched: string} | null {
  const plain = stripHtmlTags(item.ex || '').trim();
  if (!plain) return null;

  // Direct substring match on full word (or cleaned stem for bunpou/verbs)
  const target = item.k.replace(/[〜～・()（）]/g, '').trim();
  if (target.length >= 1 && plain.includes(target)) {
    return {sentence: plain.replace(target, '（　　　）'), matched: target};
  }
  // Try kanji stem (e.g. first 2 characters for suru-verbs / i-adjectives)
  if (target.length >= 3) {
    const stem = target.slice(0, 2);
    if (plain.includes(stem)) {
      return {sentence: plain.replace(stem, '（　　　）'), matched: stem};
    }
  }
  return null;
}

export interface GeneratedQuizOption {
  item: QuizVocabEntry;
  label: string;
  reading?: string;
}

export interface GeneratedQuizQuestion {
  id: string;
  type: QuizModelKey;
  item: QuizVocabEntry;
  promptMain: string;
  promptSub?: string;
  options: GeneratedQuizOption[];
  correctIndex: number;
  correctLabel: string;
}

export function countQuizBank(
  pool: QuizVocabEntry[],
  choice: QuizModeChoice,
  isBunpou = false
): number {
  const models = getActiveModelsForChoice(choice, isBunpou);
  let total = 0;
  for (const item of pool) {
    for (const m of models) {
      if (m === 'ex2k') {
        if (buildClozeSentence(item)) total += 1;
      } else if (m === 'k2r' || m === 'r2k') {
        if (item.r && item.r.trim()) total += 1;
      } else {
        total += 1;
      }
    }
  }
  return total;
}

function labelForOption(item: QuizVocabEntry, model: QuizModelKey): string {
  switch (model) {
    case 'k2r':
      return item.r;
    case 'k2m':
      return item.m;
    case 'm2k':
    case 'r2k':
    case 'ex2k':
      return item.k;
  }
}

/**
 * Generates up to `requestedCount` distinct multi-model multiple-choice questions
 * with unique distractors and Fisher-Yates shuffled option slots.
 */
export function generateMultiModelQuiz(
  pool: QuizVocabEntry[],
  choice: QuizModeChoice,
  requestedCount: number,
  isBunpou = false
): GeneratedQuizQuestion[] {
  if (pool.length < 4) return [];
  const models = getActiveModelsForChoice(choice, isBunpou);

  const candidates: {item: QuizVocabEntry; model: QuizModelKey; cloze?: string}[] = [];
  for (const item of pool) {
    for (const model of models) {
      if (model === 'ex2k') {
        const cloze = buildClozeSentence(item);
        if (cloze) candidates.push({item, model, cloze: cloze.sentence});
      } else if (model === 'k2r' || model === 'r2k') {
        if (item.r && item.r.trim()) candidates.push({item, model});
      } else {
        candidates.push({item, model});
      }
    }
  }

  const picked = shuffleArray(candidates).slice(0, Math.min(requestedCount, candidates.length));

  return picked.map(({item, model, cloze}, idx) => {
    const correctLabel = labelForOption(item, model);
    const usedLabels = new Set<string>([correctLabel]);

    // Prefer distractors from same level/difficulty first for natural JLPT feel
    const sameBucket = shuffleArray(
      pool.filter((x) => x.id !== item.id && (x.lv === item.lv || x.dif === item.dif))
    );
    const others = shuffleArray(pool.filter((x) => x.id !== item.id));
    const distractorItems: QuizVocabEntry[] = [];

    for (const cand of [...sameBucket, ...others]) {
      if (distractorItems.length >= 3) break;
      const lbl = labelForOption(cand, model);
      if (!lbl || usedLabels.has(lbl)) continue;
      usedLabels.add(lbl);
      distractorItems.push(cand);
    }

    const rawOptions: GeneratedQuizOption[] = [
      {item, label: correctLabel, reading: item.r},
      ...distractorItems.map((d) => ({item: d, label: labelForOption(d, model), reading: d.r})),
    ];

    const shuffled = shuffleArray(rawOptions);
    const correctIndex = shuffled.findIndex((o) => o.item.id === item.id);

    let promptMain = item.k;
    let promptSub: string | undefined;
    if (model === 'm2k') {
      promptMain = item.m;
    } else if (model === 'r2k') {
      promptMain = item.r;
    } else if (model === 'ex2k') {
      promptMain = cloze || item.ex;
      promptSub = item.exi;
    }

    return {
      id: `${item.id}_${model}_${idx}`,
      type: model,
      item,
      promptMain,
      promptSub,
      options: shuffled,
      correctIndex,
      correctLabel,
    };
  });
}

export interface QuizPerformanceStats {
  overallAccuracyPct: number;
  totalCorrect: number;
  totalAnswered: number;
  latestScore: number | null;
  trendDelta: number | null;
  bestScore: number;
  totalSessions: number;
}

export function computeQuizPerformanceStats(sessions: QuizSessionRecord[]): QuizPerformanceStats {
  if (sessions.length === 0) {
    return {
      overallAccuracyPct: 0,
      totalCorrect: 0,
      totalAnswered: 0,
      latestScore: null,
      trendDelta: null,
      bestScore: 0,
      totalSessions: 0,
    };
  }

  let totalCorrect = 0;
  let totalAnswered = 0;
  let bestScore = 0;
  for (const s of sessions) {
    totalCorrect += s.correct;
    totalAnswered += s.total;
    if (s.score > bestScore) bestScore = s.score;
  }

  const latestScore = sessions[0].score;
  const trendDelta = sessions.length >= 2 ? latestScore - sessions[1].score : null;

  return {
    overallAccuracyPct: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
    totalCorrect,
    totalAnswered,
    latestScore,
    trendDelta,
    bestScore,
    totalSessions: sessions.length,
  };
}
