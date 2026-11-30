import React, {useMemo, useState} from 'react';
import {CheckCircle2, RotateCcw, Volume2, VolumeX} from 'lucide-react';
import {DOKKAI_PASSAGES} from '../data';
import type {AppState, DokkaiCategory} from '../types';
import {shuffleOptions} from '../utils/shuffle';
import {speakJapanese, stopSpeaking} from '../utils/tts';
import {RubyText} from './ShellComponents';

const CATEGORIES: {id: 'ALL' | DokkaiCategory; label: string}[] = [
  {id: 'ALL', label: `Semua (${DOKKAI_PASSAGES.length})`},
  {id: 'Pendek', label: 'Pendek (短文)'},
  {id: 'Menengah', label: 'Menengah (中文)'},
  {id: 'Panjang', label: 'Panjang (長文)'},
  {id: 'Perbandingan', label: 'Perbandingan (統合)'},
  {id: 'Informasi', label: 'Pencarian Info (検索)'},
];

export function DokkaiView({
  state,
  onCompletePassage,
}: {
  state: AppState;
  onCompletePassage: (passageId: string, correct: number, total: number) => void;
}) {
  const [cat, setCat] = useState<'ALL' | DokkaiCategory>('ALL');
  const [selectedId, setSelectedId] = useState<string>(DOKKAI_PASSAGES[0]?.id || 'r1');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [attemptSeed, setAttemptSeed] = useState(1);
  const [speaking, setSpeaking] = useState(false);

  const filtered = useMemo(
    () => (cat === 'ALL' ? DOKKAI_PASSAGES : DOKKAI_PASSAGES.filter((p) => p.lv === cat)),
    [cat]
  );

  const passage =
    filtered.find((p) => p.id === selectedId) || filtered[0] || DOKKAI_PASSAGES[0];

  const charCount = useMemo(() => {
    const strip = (s: string) => s.replace(/<rt>.*?<\/rt>/g, '').replace(/<[^>]+>/g, '');
    const mainLen = passage.paras.map(strip).join('').length;
    const bLen = (passage.parasB || []).map(strip).join('').length;
    return mainLen + bLen;
  }, [passage]);

  // Dynamically shuffle all options on render to eliminate any static answer-slot bias
  const shuffledQs = useMemo(
    () =>
      passage.qs.map((q, idx) => ({
        ...q,
        shuffled: shuffleOptions(q.opts, q.a, `${passage.id}_q${idx}_s${attemptSeed}`),
      })),
    [passage, attemptSeed]
  );

  const handleSelect = (qIdx: number, optIdx: number) => {
    if (answers[qIdx] !== undefined) return;
    const next = {...answers, [qIdx]: optIdx};
    setAnswers(next);
    if (Object.keys(next).length === shuffledQs.length) {
      const correct = shuffledQs.filter((q, i) => next[i] === q.shuffled.correctIndex).length;
      onCompletePassage(passage.id, correct, shuffledQs.length);
    }
  };

  const toggleAudio = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const plain = [...passage.paras, ...(passage.parasB || [])]
      .map((p) => p.replace(/<rt>.*?<\/rt>/g, '').replace(/<[^>]+>/g, ''))
      .join(' ');
    setSpeaking(true);
    speakJapanese(plain, {rate: 0.92, onEnd: () => setSpeaking(false)});
  };

  return (
    <div className="space-y-4">
      {/* Category Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCat(c.id);
                const first =
                  c.id === 'ALL'
                    ? DOKKAI_PASSAGES[0]
                    : DOKKAI_PASSAGES.find((p) => p.lv === c.id);
                if (first) setSelectedId(first.id);
                setAnswers({});
                stopSpeaking();
                setSpeaking(false);
              }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                cat === c.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-slate-500 tabular dark:text-slate-400">
          Selesai: {state.completedDokkai.length} / {DOKKAI_PASSAGES.length}
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Passage Picker */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 px-1 text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Daftar Bacaan ({filtered.length})
          </div>
          <div className="max-h-[520px] space-y-1.5 overflow-y-auto pr-1">
            {filtered.map((p, idx) => {
              const active = p.id === passage.id;
              const done = state.completedDokkai.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setAnswers({});
                    stopSpeaking();
                    setSpeaking(false);
                  }}
                  className={`flex w-full items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition ${
                    active
                      ? 'border-sky-500 bg-sky-50/70 dark:border-sky-400 dark:bg-sky-500/10'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="jp truncate text-xs font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {p.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {p.lv} · {p.kind} · {p.qs.length} soal
                    </div>
                  </div>
                  {done && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Reading Stage + Shuffled Questions */}
        <div className="space-y-4 lg:col-span-8">
          <article className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <div className="text-xs font-medium text-slate-500 tabular dark:text-slate-400">
                  {passage.lv} · {passage.kind} · ~{charCount} karakter
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {passage.titleRuby ? (
                    <RubyText html={passage.titleRuby} showFurigana={state.furigana.dokkai} />
                  ) : (
                    <span className="jp">{passage.title}</span>
                  )}
                </h2>
              </div>

              <button
                type="button"
                onClick={toggleAudio}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {speaking ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-rose-600" />
                    <span>Berhenti</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-sky-600" />
                    <span>Bacakan Teks</span>
                  </>
                )}
              </button>
            </div>

            {/* Dual-Text Comparison Layout (統合理解) */}
            {passage.parasB && passage.parasB.length > 0 ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                  <div className="mb-2 text-xs font-bold text-sky-700 dark:text-sky-400">
                    {passage.labelA || 'Teks A'}
                  </div>
                  <div className="space-y-3 text-sm leading-8 text-slate-900 dark:text-slate-100">
                    {passage.paras.map((p, i) => (
                      <p key={i}>
                        <RubyText html={p} showFurigana={state.furigana.dokkai} />
                      </p>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                  <div className="mb-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {passage.labelB || 'Teks B'}
                  </div>
                  <div className="space-y-3 text-sm leading-8 text-slate-900 dark:text-slate-100">
                    {passage.parasB.map((p, i) => (
                      <p key={i}>
                        <RubyText html={p} showFurigana={state.furigana.dokkai} />
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3.5 text-sm leading-8 text-slate-900 dark:text-slate-100">
                {passage.paras.map((p, i) => (
                  <p key={i} className="indent-4">
                    <RubyText html={p} showFurigana={state.furigana.dokkai} />
                  </p>
                ))}
              </div>
            )}

            {/* Structured Table for Pencarian Informasi (情報検索) */}
            {passage.infoTable && (
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="jp w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <tr>
                      {passage.infoTable.headers.map((h) => (
                        <th key={h} className="border-b border-slate-200 px-3 py-2 font-bold dark:border-slate-700">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {passage.infoTable.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="bg-white dark:bg-slate-900">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-800 dark:text-slate-200">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          {/* Questions with Shuffled Options */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Soal Pemahaman (Opsi Diacak Otomatis)
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setAttemptSeed((s) => s + 1);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Acak Ulang Opsi</span>
              </button>
            </div>

            <div className="space-y-4">
              {shuffledQs.map((q, qIdx) => {
                const picked = answers[qIdx];
                const revealed = picked !== undefined;
                return (
                  <div key={qIdx} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                    <p className="jp text-sm font-semibold text-slate-900 dark:text-white">
                      問{qIdx + 1}. {q.q}
                    </p>
                    <div className="mt-3 space-y-2">
                      {q.shuffled.options.map((opt, optIdx) => {
                        const isCorrect = optIdx === q.shuffled.correctIndex;
                        const isPicked = picked === optIdx;
                        let cls =
                          'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
                        if (revealed) {
                          if (isCorrect)
                            cls =
                              'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200';
                          else if (isPicked)
                            cls =
                              'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/15 dark:text-rose-200';
                        }
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={revealed}
                            onClick={() => handleSelect(qIdx, optIdx)}
                            className={`jp flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${cls}`}
                          >
                            <span className="font-mono font-bold">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {revealed && (
                      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-white">Pembahasan: </strong>
                        {q.d}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
