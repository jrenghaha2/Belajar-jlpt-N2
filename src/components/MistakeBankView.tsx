import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Play,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {AppState, MistakeRecord, MistakeSource} from '../types';
import {shuffleOptions} from '../utils/shuffle';
import {Jp} from './Jp';

type FilterGroup = 'ALL' | 'n2-formats' | 'quiz' | 'dokkai' | 'traps' | 'exam';

const SOURCE_LABELS: Record<MistakeSource, string> = {
  'n2-gokeisei': 'Format N2 · 語形成',
  'n2-cloze': 'Format N2 · 文章の文法',
  'n2-usage': 'Format N2 · 用法',
  'n2-paraphrase': 'Format N2 · 言い換え',
  quiz: 'Kuis 5 Model',
  dokkai: 'Dokkai',
  traps: 'Jebakan N2',
  diagnostic: 'Diagnostik',
  mock: 'Mock Exam',
};

function matchesGroup(source: MistakeSource, group: FilterGroup): boolean {
  if (group === 'ALL') return true;
  if (group === 'n2-formats') {
    return (
      source === 'n2-gokeisei' ||
      source === 'n2-cloze' ||
      source === 'n2-usage' ||
      source === 'n2-paraphrase'
    );
  }
  if (group === 'exam') return source === 'mock' || source === 'diagnostic';
  return source === group;
}

export function MistakeBankView({
  state,
  onResolveMistake,
  onClearMistakes,
  onNavigatePractice,
}: {
  state: AppState;
  onResolveMistake: (id: string) => void;
  onClearMistakes: () => void;
  onNavigatePractice: (sub: 'n2-formats' | 'quiz' | 'dokkai') => void;
}) {
  const [group, setGroup] = useState<FilterGroup>('ALL');
  const [confirmClear, setConfirmClear] = useState(false);

  // Drill mode state
  const [drillItems, setDrillItems] = useState<MistakeRecord[] | null>(null);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillSeed, setDrillSeed] = useState(1);
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [resolvedInDrill, setResolvedInDrill] = useState(0);

  const filtered = useMemo(
    () => state.mistakeBank.filter((m) => matchesGroup(m.source, group)),
    [state.mistakeBank, group]
  );

  const currentDrill = drillItems ? drillItems[drillIdx] || null : null;
  const shuffledDrill = useMemo(() => {
    if (!currentDrill) return null;
    return shuffleOptions(
      currentDrill.options,
      currentDrill.correctIndex,
      `mb_${currentDrill.id}_${drillSeed}`
    );
  }, [currentDrill, drillSeed]);

  const startDrill = () => {
    if (filtered.length === 0) return;
    setDrillItems([...filtered]);
    setDrillIdx(0);
    setDrillSeed((s) => s + 1);
    setPickedOpt(null);
    setResolvedInDrill(0);
  };

  const handleDrillPick = (optIdx: number) => {
    if (pickedOpt !== null || !currentDrill || !shuffledDrill) return;
    setPickedOpt(optIdx);
    if (optIdx === shuffledDrill.correctIndex) {
      onResolveMistake(currentDrill.id);
      setResolvedInDrill((n) => n + 1);
    }
  };

  const nextDrill = () => {
    if (!drillItems) return;
    if (drillIdx + 1 < drillItems.length) {
      setDrillIdx((i) => i + 1);
      setPickedOpt(null);
    } else {
      setDrillItems(null);
      setPickedOpt(null);
    }
  };

  // Active Drill Stage
  if (drillItems && currentDrill && shuffledDrill) {
    const isRight = pickedOpt === shuffledDrill.correctIndex;
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="font-bold text-slate-900 tabular dark:text-white">
            Latih Ulang Bank Salah · {drillIdx + 1} / {drillItems.length}
          </span>
          <div className="flex items-center gap-3">
            <span className="font-semibold text-emerald-700 tabular dark:text-emerald-400">
              Tuntas: {resolvedInDrill}
            </span>
            <button
              type="button"
              onClick={() => {
                setDrillItems(null);
                setPickedOpt(null);
              }}
              className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Keluar
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-sky-700 dark:text-sky-400">
              {currentDrill.categoryLabel}
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              Pernah salah {currentDrill.wrongCount}x
            </span>
          </div>

          <Jp as="p" className="mt-3 text-base font-bold leading-relaxed text-slate-900 dark:text-white">
            {currentDrill.prompt}
          </Jp>

          <div className="mt-4 space-y-2">
            {shuffledDrill.options.map((opt, oIdx) => {
              const isCorrect = oIdx === shuffledDrill.correctIndex;
              const isPicked = pickedOpt === oIdx;
              let cls =
                'border-slate-200 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
              if (pickedOpt !== null) {
                if (isCorrect)
                  cls =
                    'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                else if (isPicked)
                  cls =
                    'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
                else cls = 'border-slate-200 opacity-50 dark:border-slate-800';
              }
              return (
                <button lang="ja"
                  key={oIdx}
                  type="button"
                  disabled={pickedOpt !== null}
                  onClick={() => handleDrillPick(oIdx)}
                  className={`jp flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm font-medium transition ${cls}`}
                >
                  <span className="font-mono font-bold opacity-70">
                    {String.fromCharCode(65 + oIdx)}.
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {pickedOpt !== null && (
            <div className="mt-4 space-y-3">
              <div
                className={`rounded-lg border p-3 text-xs leading-relaxed ${
                  isRight
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200'
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 font-bold">
                  {isRight ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Tepat! Soal ini otomatis ditandai tuntas &amp; dihapus dari Bank Salah.</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" />
                      <span>Belum tepat — soal tetap disimpan di Bank Salah untuk diulang lagi.</span>
                    </>
                  )}
                </div>
                {currentDrill.explanation && <p>{currentDrill.explanation}</p>}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={nextDrill}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-sky-600"
                >
                  <span>{drillIdx + 1 < drillItems.length ? 'Soal Berikutnya' : 'Selesai Latih Ulang'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-rose-600 uppercase dark:text-rose-400">
              Bank Kesalahan Otomatis
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              Bank Salah ({state.mistakeBank.length} Butir Aktif)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Setiap jawaban salah dari Kuis 5 Model, Format JLPT N2, Dokkai, Jebakan N2, Diagnostik, dan Mock Exam terkumpul di sini. Jawab benar saat latih ulang untuk menuntaskannya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filtered.length > 0 && (
              <button
                type="button"
                onClick={startDrill}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Latih Ulang ({filtered.length} Soal)</span>
              </button>
            )}
            {state.mistakeBank.length > 0 && (
              confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearMistakes();
                      setConfirmClear(false);
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    Ya, Kosongkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Kosongkan</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Source Filters */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          {(
            [
              ['ALL', `Semua (${state.mistakeBank.length})`],
              [
                'n2-formats',
                `Format JLPT N2 (${state.mistakeBank.filter((m) => matchesGroup(m.source, 'n2-formats')).length})`,
              ],
              ['quiz', `Kuis 5 Model (${state.mistakeBank.filter((m) => m.source === 'quiz').length})`],
              ['dokkai', `Dokkai (${state.mistakeBank.filter((m) => m.source === 'dokkai').length})`],
              ['traps', `Jebakan N2 (${state.mistakeBank.filter((m) => m.source === 'traps').length})`],
              [
                'exam',
                `Mock & Diagnostik (${state.mistakeBank.filter((m) => matchesGroup(m.source, 'exam')).length})`,
              ],
            ] as [FilterGroup, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setGroup(id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                group === id
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
          <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            {state.mistakeBank.length === 0
              ? 'Bank Salah Masih Bersih!'
              : 'Tidak ada kesalahan di kategori ini'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-400">
            Mulai latihan soal Format JLPT N2, Kuis 5 Model, atau Dokkai. Setiap jawaban yang meleset akan otomatis masuk ke sini agar mudah kamu bereskan satu per satu.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigatePractice('n2-formats')}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              Latihan Format JLPT N2
            </button>
            <button
              type="button"
              onClick={() => onNavigatePractice('quiz')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Buka Kuis 5 Model
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {SOURCE_LABELS[m.source]}
                  </span>
                  <span className="font-semibold text-sky-700 dark:text-sky-400">
                    {m.categoryLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-3 w-3" />
                    Salah {m.wrongCount}x
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onResolveMistake(m.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Tandai Tuntas</span>
                </button>
              </div>

              <Jp as="p" className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                {m.prompt}
              </Jp>

              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <span className="text-emerald-700 dark:text-emerald-400">
                  <strong>Jawaban benar:</strong>{' '}
                  <Jp>{m.options[m.correctIndex]}</Jp>
                </span>
                {m.lastPickedIndex !== undefined && m.lastPickedIndex !== m.correctIndex && (
                  <span className="text-rose-600 dark:text-rose-400">
                    <strong>Pilihan terakhirmu:</strong>{' '}
                    <Jp>{m.options[m.lastPickedIndex]}</Jp>
                  </span>
                )}
              </div>

              {m.explanation && (
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  {m.explanation}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
