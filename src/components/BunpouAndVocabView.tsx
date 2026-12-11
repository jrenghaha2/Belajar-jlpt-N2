import {Fragment, useCallback, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Eye,
  Filter,
  RotateCcw,
  Shuffle,
  StickyNote,
  Volume2,
  X,
} from 'lucide-react';
import type {AppState, Difficulty, JlptLevel, VocabTopic} from '../types';
import {BUNPOU_LIST} from '../data/bunpou';
import {KONTRAS_GROUPS} from '../data/kontras';
import {KANJI_VOCAB, KOTOBA_LIST} from '../data/vocab';
import {shuffleArray, shuffleOptions} from '../utils/shuffle';
import {speakJapanese} from '../utils/tts';
import {classifyVocabTopic, VOCAB_TOPICS} from '../utils/vocabTopics';
import {RubyText} from './ShellComponents';
import {Jp} from './Jp';

type ListStatusKey = 'unmarked' | 'mastered' | 'hard';

function InlineNoteEditor({
  note,
  onSave,
  label,
}: {
  note: string;
  onSave: (val: string) => void;
  label: string;
}) {
  const [draft, setDraft] = useState(note);
  const [savedFlash, setSavedFlash] = useState(false);

  const handleSave = () => {
    onSave(draft);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1400);
  };

  return (
    <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 dark:border-amber-800/60 dark:bg-amber-950/20">
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-bold text-amber-900 dark:text-amber-300">
        <span className="inline-flex items-center gap-1">
          <StickyNote className="h-3 w-3" />
          <span>Catatan Pribadi / Mnemonic</span>
        </span>
        {savedFlash && <span className="text-emerald-700 dark:text-emerald-400">✓ Tersimpan</span>}
      </div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== note) onSave(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            }
          }}
          aria-label={`Catatan pribadi untuk ${label}`}
          placeholder="Tulis jembatan keledai / catatan sendiri..."
          className="flex-1 rounded-md border border-amber-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button
          type="button"
          onClick={handleSave}
          className="rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
        >
          Simpan
        </button>
      </div>
    </div>
  );
}

export function VocabListView({
  state,
  onMarkStatus,
  onSetCardNote,
}: {
  state: AppState;
  onMarkStatus?: (
    id: string,
    deck: 'kanji' | 'kotoba',
    status: 'mastered' | 'hard' | 'unmarked'
  ) => void;
  onSetCardNote?: (id: string, note: string) => void;
}) {
  const [source, setSource] = useState<'kanji' | 'kotoba'>('kanji');
  const [search, setSearch] = useState('');
  const [lv, setLv] = useState<'ALL' | JlptLevel>('ALL');
  const [dif, setDif] = useState<'ALL' | Difficulty>('ALL');
  const [topicFilter, setTopicFilter] = useState<'ALL' | VocabTopic>('ALL');
  const [selectedStatuses, setSelectedStatuses] = useState<ListStatusKey[]>([]);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState(1);
  const pageSize = 24;

  const masteredSet = useMemo(() => {
    const s = new Set<string>([...state.masteredKanji, ...state.masteredKotoba]);
    for (const c of Object.values(state.srs)) {
      if (c.lastRating === 'good' || c.lastRating === 'easy') s.add(c.id);
    }
    return s;
  }, [state.masteredKanji, state.masteredKotoba, state.srs]);

  const hardSet = useMemo(() => {
    const s = new Set<string>([...state.hardKanji, ...state.hardKotoba]);
    for (const c of Object.values(state.srs)) {
      if (c.lastRating === 'hard' || c.lastRating === 'again') s.add(c.id);
    }
    return s;
  }, [state.hardKanji, state.hardKotoba, state.srs]);

  const getStatus = useCallback(
    (id: string): ListStatusKey => {
      if (hardSet.has(id)) return 'hard';
      if (masteredSet.has(id)) return 'mastered';
      return 'unmarked';
    },
    [hardSet, masteredSet]
  );

  const topicMap = useMemo(() => {
    const map = new Map<string, VocabTopic>();
    const list = source === 'kanji' ? KANJI_VOCAB : KOTOBA_LIST;
    for (const it of list) {
      map.set(it.id, classifyVocabTopic(it));
    }
    return map;
  }, [source]);

  const topicCounts = useMemo(() => {
    const counts: Record<VocabTopic, number> = {
      bisnis: 0,
      berita: 0,
      sains: 0,
      akademik: 0,
      emosi: 0,
      harian: 0,
    };
    for (const t of topicMap.values()) {
      counts[t] += 1;
    }
    return counts;
  }, [topicMap]);

  const baseMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = source === 'kanji' ? KANJI_VOCAB : KOTOBA_LIST;
    return list.filter((it) => {
      if (lv !== 'ALL' && it.lv !== lv) return false;
      if (dif !== 'ALL' && it.dif !== dif) return false;
      if (topicFilter !== 'ALL' && topicMap.get(it.id) !== topicFilter) return false;
      if (!q) return true;
      const note = (state.cardNotes[it.id] || '').toLowerCase();
      return (
        it.k.toLowerCase().includes(q) ||
        it.r.toLowerCase().includes(q) ||
        it.m.toLowerCase().includes(q) ||
        it.exi.toLowerCase().includes(q) ||
        it.ex.toLowerCase().includes(q) ||
        note.includes(q)
      );
    });
  }, [source, search, lv, dif, topicFilter, topicMap, state.cardNotes]);

  const statusCounts = useMemo(() => {
    let unmarked = 0;
    let mastered = 0;
    let hard = 0;
    for (const it of baseMatches) {
      const st = getStatus(it.id);
      if (st === 'mastered') mastered += 1;
      else if (st === 'hard') hard += 1;
      else unmarked += 1;
    }
    return {all: baseMatches.length, unmarked, mastered, hard};
  }, [baseMatches, getStatus]);

  const items = useMemo(() => {
    let filtered = baseMatches;
    if (selectedStatuses.length > 0) {
      const allow = new Set(selectedStatuses);
      filtered = filtered.filter((it) => allow.has(getStatus(it.id)));
    }
    if (shuffleOn) {
      void shuffleSeed;
      return shuffleArray(filtered);
    }
    return filtered;
  }, [baseMatches, selectedStatuses, getStatus, shuffleOn, shuffleSeed]);

  const toggleStatus = (key: ListStatusKey) => {
    setPage(1);
    setSelectedStatuses((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      return next.length === 3 ? [] : next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const slice = items.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSource('kanji');
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                source === 'kanji'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Kosakata Kanji ({KANJI_VOCAB.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSource('kotoba');
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                source === 'kotoba'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              Kotoba ({KOTOBA_LIST.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kanji, kana, arti, contoh..."
              className="w-52 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {source === 'kanji' && (
              <select
                value={lv}
                onChange={(e) => {
                  setLv(e.target.value as 'ALL' | JlptLevel);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Semua Level</option>
                <option value="N2">N2 ({KANJI_VOCAB.filter((k) => k.lv === 'N2').length})</option>
                <option value="N3">N3 ({KANJI_VOCAB.filter((k) => k.lv === 'N3').length})</option>
              </select>
            )}
            <select
              aria-label="Filter kesulitan kosakata"
              value={dif}
              onChange={(e) => {
                setDif(e.target.value as 'ALL' | Difficulty);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Semua Kesulitan</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <select
              aria-label="Filter tema kosakata"
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value as 'ALL' | VocabTopic);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Semua Tema</option>
              {VOCAB_TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label} ({topicCounts[t.id]})
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={shuffleOn}
              onClick={() => {
                setShuffleOn((s) => !s);
                setShuffleSeed((n) => n + 1);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                shuffleOn
                  ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Acak: {shuffleOn ? 'nyala' : 'mati'}</span>
            </button>
            {shuffleOn && items.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setShuffleSeed((n) => n + 1);
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Acak ulang</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-select Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter status daftar">
            <button
              type="button"
              aria-pressed={selectedStatuses.length === 0}
              onClick={() => {
                setSelectedStatuses([]);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                selectedStatuses.length === 0
                  ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Filter className="h-3 w-3" />
              <span>Semua ({statusCounts.all})</span>
            </button>
            {(
              [
                {key: 'unmarked' as const, label: 'Belum ditandai', count: statusCounts.unmarked, icon: Circle},
                {key: 'mastered' as const, label: 'Sudah hafal', count: statusCounts.mastered, icon: CheckCircle2},
                {key: 'hard' as const, label: 'Sulit', count: statusCounts.hard, icon: AlertTriangle},
              ]
            ).map((f) => {
              const active = selectedStatuses.includes(f.key);
              const Icon = f.icon;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleStatus(f.key)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    active
                      ? f.key === 'mastered'
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : f.key === 'hard'
                          ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                          : 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {active ? <Check className="h-3 w-3 stroke-[3]" /> : <Icon className="h-3 w-3" />}
                  <span>
                    {f.label} ({f.count})
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-500 tabular dark:text-slate-400">
            Ketuk baris untuk contoh kalimat · {items.length} kosakata
          </span>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {slice.map((item) => {
          const srs = state.srs[item.id];
          const status = getStatus(item.id);
          const isOpen = expandedIds.has(item.id);
          return (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleExpand(item.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Jp className="min-w-[3.5rem] shrink-0 text-center text-2xl font-bold text-slate-900 dark:text-white">
                    {item.k}
                  </Jp>
                  <div className="min-w-0 flex-1">
                    <Jp as="div" className="truncate text-sm font-bold text-sky-700 dark:text-sky-400">
                      {item.r}
                    </Jp>
                    <div className="line-clamp-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                      {item.m}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500 tabular dark:text-slate-400">
                      <span>
                        {item.lv} · {item.dif} ·{' '}
                        {VOCAB_TOPICS.find((t) => t.id === topicMap.get(item.id))?.label}
                        {srs ? ` · ${srs.interval}h` : ''}
                      </span>
                      {status === 'mastered' && (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          · ✓ Hafal
                        </span>
                      )}
                      {status === 'hard' && (
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          · ⚠ Sulit
                        </span>
                      )}
                      {state.cardNotes[item.id] && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700 dark:text-amber-300">
                          · <StickyNote className="h-3 w-3" /> Catatan
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => speakJapanese(item.r || item.k)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-300"
                  aria-label={`Putar pelafalan ${item.k}`}
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>

              {isOpen && (
                <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                    <div className="flex items-start justify-between gap-2">
                      <RubyText
                        html={item.exRuby}
                        showFurigana={state.furigana.examples}
                        className="text-sm leading-relaxed text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => speakJapanese(item.ex)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-200/80 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>Kalimat</span>
                      </button>
                    </div>
                    <div className="mt-1 text-slate-500 dark:text-slate-400">{item.exi}</div>
                  </div>

                  {'collocations' in item && item.collocations && item.collocations.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      <strong className="text-slate-700 dark:text-slate-300">Kolokasi: </strong>
                      {item.collocations.map(([c, m], cIdx) => {
                        const ruby =
                          'collocationsRuby' in item && item.collocationsRuby?.[cIdx]
                            ? item.collocationsRuby[cIdx]
                            : c;
                        return (
                          <Fragment key={`${c}_${cIdx}`}>
                            {cIdx > 0 && ' · '}
                            <RubyText html={ruby} showFurigana={state.furigana.examples} /> ({m})
                          </Fragment>
                        );
                      })}
                    </div>
                  )}

                  {onMarkStatus && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onMarkStatus(item.id, source, status === 'mastered' ? 'unmarked' : 'mastered')
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          status === 'mastered'
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {status === 'mastered' ? '✓ Sudah Hafal' : 'Tandai Hafal'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onMarkStatus(item.id, source, status === 'hard' ? 'unmarked' : 'hard')
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          status === 'hard'
                            ? 'bg-amber-500 text-white'
                            : 'border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {status === 'hard' ? '⚠ Ditandai Sulit' : 'Tandai Sulit'}
                      </button>
                    </div>
                  )}
                  {onSetCardNote && (
                    <InlineNoteEditor
                      key={`${item.id}_${state.cardNotes[item.id] || ''}`}
                      note={state.cardNotes[item.id] || ''}
                      onSave={(val) => onSetCardNote(item.id, val)}
                      label={item.k}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-600 tabular dark:text-slate-400">
        <span>
          Menampilkan {slice.length} dari {items.length} entri
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40 dark:border-slate-700"
          >
            Sebelumnya
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40 dark:border-slate-700"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
}

type BunpouStatusFilter = 'ALL' | 'learned' | 'unlearned';

export function BunpouView({
  state,
  onToggleLearned,
  onSetCardNote,
}: {
  state: AppState;
  onToggleLearned: (id: string) => void;
  onSetCardNote?: (id: string, note: string) => void;
}) {
  const [lv, setLv] = useState<'ALL' | JlptLevel>('ALL');
  const [statusFilter, setStatusFilter] = useState<BunpouStatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [shuffleOn, setShuffleOn] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [openId, setOpenId] = useState<string | null>(BUNPOU_LIST[0]?.id || null);

  // Interactive active-recall Review mode for learned (or currently filtered) Bunpou
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewRevealed, setReviewRevealed] = useState(false);

  const n2Count = useMemo(() => BUNPOU_LIST.filter((b) => b.lv === 'N2').length, []);
  const n3Count = BUNPOU_LIST.length - n2Count;

  const learnedSet = useMemo(() => new Set(state.learnedBunpou), [state.learnedBunpou]);

  const baseMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUNPOU_LIST.filter((b) => {
      if (lv !== 'ALL' && b.lv !== lv) return false;
      if (!q) return true;
      const note = (state.cardNotes[b.id] || '').toLowerCase();
      return (
        b.p.toLowerCase().includes(q) ||
        (b.pRuby ? b.pRuby.toLowerCase().includes(q) : false) ||
        b.m.toLowerCase().includes(q) ||
        b.d.toLowerCase().includes(q) ||
        note.includes(q)
      );
    });
  }, [lv, search, state.cardNotes]);

  const statusCounts = useMemo(() => {
    let learned = 0;
    for (const b of baseMatches) {
      if (learnedSet.has(b.id)) learned += 1;
    }
    return {
      all: baseMatches.length,
      learned,
      unlearned: baseMatches.length - learned,
    };
  }, [baseMatches, learnedSet]);

  const filtered = useMemo(() => {
    let list = baseMatches;
    if (statusFilter === 'learned') {
      list = list.filter((b) => learnedSet.has(b.id));
    } else if (statusFilter === 'unlearned') {
      list = list.filter((b) => !learnedSet.has(b.id));
    }
    if (shuffleOn) {
      void shuffleSeed;
      return shuffleArray(list);
    }
    return list;
  }, [baseMatches, statusFilter, learnedSet, shuffleOn, shuffleSeed]);

  const safeReviewIdx = filtered.length > 0 ? Math.min(reviewIdx, filtered.length - 1) : 0;
  const reviewItem = reviewMode ? filtered[safeReviewIdx] || null : null;

  const startLearnedReview = () => {
    setStatusFilter('learned');
    setReviewMode(true);
    setReviewIdx(0);
    setReviewRevealed(false);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pola Bunpou JLPT ({BUNPOU_LIST.length} Pola · {n2Count} N2 · {n3Count} N3)
            </h2>
            <p className="text-xs text-slate-500 tabular dark:text-slate-400">
              Sudah dipelajari: {state.learnedBunpou.length} / {BUNPOU_LIST.length} · Menampilkan{' '}
              {filtered.length} pola
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setReviewIdx(0);
                setReviewRevealed(false);
              }}
              placeholder="Cari pola, arti, atau catatan..."
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:w-52 sm:flex-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <select
              aria-label="Filter level bunpou"
              value={lv}
              onChange={(e) => {
                setLv(e.target.value as 'ALL' | JlptLevel);
                setReviewIdx(0);
                setReviewRevealed(false);
              }}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Semua ({BUNPOU_LIST.length})</option>
              <option value="N2">N2 ({n2Count})</option>
              <option value="N3">N3 ({n3Count})</option>
            </select>
          </div>
        </div>

        {/* Status Filter & Review Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter status belajar bunpou"
          >
            {(
              [
                {key: 'ALL' as const, label: 'Semua', count: statusCounts.all, icon: Filter},
                {
                  key: 'learned' as const,
                  label: 'Sudah dipelajari',
                  count: statusCounts.learned,
                  icon: CheckCircle2,
                },
                {
                  key: 'unlearned' as const,
                  label: 'Belum dipelajari',
                  count: statusCounts.unlearned,
                  icon: Circle,
                },
              ]
            ).map((tab) => {
              const active = statusFilter === tab.key;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setReviewIdx(0);
                    setReviewRevealed(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? tab.key === 'learned'
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="tabular">
                    {tab.label} ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={shuffleOn}
              onClick={() => {
                setShuffleOn((s) => !s);
                setShuffleSeed((n) => n + 1);
                setReviewIdx(0);
                setReviewRevealed(false);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                shuffleOn
                  ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Acak</span>
            </button>

            {reviewMode ? (
              <button
                type="button"
                onClick={() => setReviewMode(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
                <span>Tutup Review</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={statusCounts.learned === 0}
                onClick={startLearnedReview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="tabular">
                  Review Dipelajari ({statusCounts.learned})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Active-Recall Review Mode */}
      {reviewMode ? (
        reviewItem ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs dark:border-emerald-800/60 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <BookOpen className="h-4 w-4" />
                <span>
                  Mode Review Bunpou
                  {lv !== 'ALL' ? ` · ${lv}` : ''}
                  {statusFilter === 'learned'
                    ? ' · Sudah Dipelajari'
                    : statusFilter === 'unlearned'
                      ? ' · Belum Dipelajari'
                      : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 tabular dark:text-slate-400">
                <span>
                  Kartu {safeReviewIdx + 1} / {filtered.length}
                </span>
                {filtered.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShuffleOn(true);
                      setShuffleSeed((n) => n + 1);
                      setReviewIdx(0);
                      setReviewRevealed(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Acak Ulang</span>
                  </button>
                )}
              </div>
            </div>

            {/* Front prompt */}
            <div className="py-6 text-center">
              <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {reviewItem.lv}
                {learnedSet.has(reviewItem.id) ? ' · ✓ Dipelajari' : ' · Belum Dipelajari'}
              </span>
              <div className="mt-3 text-2xl font-extrabold leading-relaxed text-slate-900 sm:text-3xl dark:text-white">
                {reviewItem.pRuby ? (
                  <RubyText html={reviewItem.pRuby} showFurigana={state.furigana.examples} />
                ) : (
                  <span lang="ja" className="jp">
                    {reviewItem.p}
                  </span>
                )}
              </div>
              {!reviewRevealed && (
                <div className="mt-5">
                  <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                    Coba ingat arti, sambungan (接続), dan contoh pemakaiannya terlebih dahulu.
                  </p>
                  <button
                    type="button"
                    onClick={() => setReviewRevealed(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Tampilkan Arti &amp; Contoh</span>
                  </button>
                </div>
              )}
            </div>

            {/* Back reveal */}
            {reviewRevealed && (
              <div className="space-y-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                <div>
                  <div className="text-base font-bold text-sky-700 dark:text-sky-400">
                    {reviewItem.m}
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
                    {reviewItem.d}
                  </p>
                </div>

                {reviewItem.setsu && (
                  <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Sambungan (接続):{' '}
                    </span>
                    <span lang="ja" className="jp text-slate-700 dark:text-slate-300">
                      {reviewItem.setsu}
                    </span>
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-start justify-between gap-2">
                    <RubyText
                      html={reviewItem.ex}
                      showFurigana={state.furigana.examples}
                      className="text-sm text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => speakJapanese(reviewItem.ex)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Putar audio contoh bunpou"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-1 text-slate-600 dark:text-slate-400">{reviewItem.exi}</div>
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                  {reviewItem.nua && (
                    <div className="rounded-lg bg-sky-50/70 p-2.5 dark:bg-sky-500/10">
                      <div className="font-bold text-sky-900 dark:text-sky-300">Nuansa</div>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">{reviewItem.nua}</p>
                    </div>
                  )}
                  {reviewItem.miss && (
                    <div className="rounded-lg bg-rose-50/70 p-2.5 dark:bg-rose-500/10">
                      <div className="font-bold text-rose-900 dark:text-rose-300">
                        Kesalahan Umum
                      </div>
                      <p lang="ja" className="jp mt-0.5 text-slate-700 dark:text-slate-300">
                        {reviewItem.miss}
                      </p>
                    </div>
                  )}
                  {reviewItem.simi && (
                    <div className="rounded-lg bg-amber-50/70 p-2.5 dark:bg-amber-500/10">
                      <div className="font-bold text-amber-900 dark:text-amber-300">Pola Mirip</div>
                      <p lang="ja" className="jp mt-0.5 text-slate-700 dark:text-slate-300">
                        {reviewItem.simi}
                      </p>
                    </div>
                  )}
                </div>

                {onSetCardNote && (
                  <InlineNoteEditor
                    key={`review_${reviewItem.id}_${state.cardNotes[reviewItem.id] || ''}`}
                    note={state.cardNotes[reviewItem.id] || ''}
                    onSave={(val) => onSetCardNote(reviewItem.id, val)}
                    label={reviewItem.p}
                  />
                )}
              </div>
            )}

            {/* Review Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onToggleLearned(reviewItem.id);
                  if (statusFilter === 'learned' && safeReviewIdx >= filtered.length - 1) {
                    setReviewIdx(Math.max(0, filtered.length - 2));
                  }
                  setReviewRevealed(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  learnedSet.has(reviewItem.id)
                    ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {learnedSet.has(reviewItem.id)
                    ? 'Lupa · Hapus dari Dipelajari'
                    : 'Tandai Sudah Dipelajari'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={filtered.length <= 1}
                  onClick={() => {
                    setReviewIdx((i) => (i - 1 + filtered.length) % filtered.length);
                    setReviewRevealed(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={filtered.length <= 1}
                  onClick={() => {
                    setReviewIdx((i) => (i + 1) % filtered.length);
                    setReviewRevealed(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-sky-600 dark:hover:bg-sky-500"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Tidak ada pola Bunpou untuk direview pada filter ini.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Coba ganti level (Semua / N2 / N3) atau tandai pola baru sebagai Sudah Dipelajari.
            </p>
            <button
              type="button"
              onClick={() => {
                setReviewMode(false);
                setStatusFilter('ALL');
              }}
              className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              Kembali ke Daftar Bunpou
            </button>
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {statusFilter === 'learned'
              ? `Belum ada pola Bunpou${lv !== 'ALL' ? ` ${lv}` : ''} yang ditandai sudah dipelajari.`
              : 'Tidak ada pola Bunpou yang cocok dengan filter ini.'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {statusFilter === 'learned'
              ? 'Buka salah satu pola lalu ketuk "Tandai Sudah Dipelajari" agar masuk daftar review.'
              : 'Coba ubah kata kunci pencarian atau filter level/status.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setSearch('');
            }}
            className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Tampilkan Semua Pola
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((b) => {
            const isOpen = openId === b.id;
            const learned = learnedSet.has(b.id);
            return (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : b.id)}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold leading-relaxed text-slate-900 dark:text-white">
                        {b.pRuby ? (
                          <RubyText html={b.pRuby} showFurigana={state.furigana.examples} />
                        ) : (
                          <span lang="ja" className="jp">
                            {b.p}
                          </span>
                        )}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        · {b.lv}
                        {learned ? ' · ✓ Dipelajari' : ''}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-sky-700 dark:text-sky-400">
                      {b.m}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-slate-100 px-4 pt-3 pb-4 text-xs dark:border-slate-800">
                    <p className="leading-relaxed text-slate-700 dark:text-slate-300">{b.d}</p>

                    {b.setsu && (
                      <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/60">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          Sambungan (接続):{' '}
                        </span>
                        <span lang="ja" className="jp text-slate-700 dark:text-slate-300">
                          {b.setsu}
                        </span>
                      </div>
                    )}

                    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                      <div className="flex items-start justify-between gap-2">
                        <RubyText
                          html={b.ex}
                          showFurigana={state.furigana.examples}
                          className="text-sm text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => speakJapanese(b.ex)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label="Putar audio contoh bunpou"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-1 text-slate-600 dark:text-slate-400">{b.exi}</div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      {b.nua && (
                        <div className="rounded-lg bg-sky-50/70 p-2.5 dark:bg-sky-500/10">
                          <div className="font-bold text-sky-900 dark:text-sky-300">Nuansa</div>
                          <p className="mt-0.5 text-slate-700 dark:text-slate-300">{b.nua}</p>
                        </div>
                      )}
                      {b.miss && (
                        <div className="rounded-lg bg-rose-50/70 p-2.5 dark:bg-rose-500/10">
                          <div className="font-bold text-rose-900 dark:text-rose-300">
                            Kesalahan Umum
                          </div>
                          <p lang="ja" className="jp mt-0.5 text-slate-700 dark:text-slate-300">
                            {b.miss}
                          </p>
                        </div>
                      )}
                      {b.simi && (
                        <div className="rounded-lg bg-amber-50/70 p-2.5 dark:bg-amber-500/10">
                          <div className="font-bold text-amber-900 dark:text-amber-300">
                            Pola Mirip
                          </div>
                          <p lang="ja" className="jp mt-0.5 text-slate-700 dark:text-slate-300">
                            {b.simi}
                          </p>
                        </div>
                      )}
                    </div>

                    {onSetCardNote && (
                      <InlineNoteEditor
                        key={`${b.id}_${state.cardNotes[b.id] || ''}`}
                        note={state.cardNotes[b.id] || ''}
                        onSave={(val) => onSetCardNote(b.id, val)}
                        label={b.p}
                      />
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onToggleLearned(b.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          learned
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{learned ? 'Sudah Dipelajari' : 'Tandai Sudah Dipelajari'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function KontrasView({
  onRecordQuiz,
  showFurigana = true,
}: {
  onRecordQuiz: (correct: number, total: number) => void;
  showFurigana?: boolean;
}) {
  const [groupId, setGroupId] = useState(KONTRAS_GROUPS[0]?.id || 'g1');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [attemptSeed, setAttemptSeed] = useState(1);

  const group = KONTRAS_GROUPS.find((g) => g.id === groupId) || KONTRAS_GROUPS[0];

  const shuffledQuizzes = useMemo(
    () =>
      group.quiz.map((q, idx) => ({
        ...q,
        shuffled: shuffleOptions(q.opts, q.a, `${group.id}_${idx}_${attemptSeed}`),
      })),
    [group, attemptSeed]
  );

  const selectOption = (qIdx: number, optIdx: number) => {
    if (answers[qIdx] !== undefined) return;
    const next = {...answers, [qIdx]: optIdx};
    setAnswers(next);
    if (Object.keys(next).length === shuffledQuizzes.length) {
      const correct = shuffledQuizzes.filter((q, i) => next[i] === q.shuffled.correctIndex).length;
      onRecordQuiz(correct, shuffledQuizzes.length);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {KONTRAS_GROUPS.map((g) => (
          <button lang="ja"
            key={g.id}
            type="button"
            onClick={() => {
              setGroupId(g.id);
              setAnswers({});
            }}
            className={`jp rounded-lg px-3 py-1.5 text-xs font-semibold ${
              g.id === group.id
                ? 'bg-sky-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <Jp as="h2" className="text-base font-bold text-slate-900 dark:text-white">{group.title}</Jp>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{group.desc}</p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {group.items.map(([pattern, nuance, ex]) => (
            <div
              key={pattern}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <Jp as="div" className="text-sm font-bold text-sky-700 dark:text-sky-400">{pattern}</Jp>
              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{nuance}</p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                <RubyText html={ex} showFurigana={showFurigana} />
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Latihan Pembeda (Opsi Teracak)
            </h3>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setAttemptSeed((s) => s + 1);
              }}
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Acak &amp; Ulangi
            </button>
          </div>

          {shuffledQuizzes.map((q, qIdx) => {
            const picked = answers[qIdx];
            const revealed = picked !== undefined;
            return (
              <div key={qIdx} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <Jp as="p" className="text-sm font-semibold text-slate-900 dark:text-white">
                  {qIdx + 1}. <RubyText html={q.q} showFurigana={showFurigana} />
                </Jp>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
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
                      <button lang="ja"
                        key={optIdx}
                        type="button"
                        disabled={revealed}
                        onClick={() => selectOption(qIdx, optIdx)}
                        className={`jp rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${cls}`}
                      >
                        {String.fromCharCode(65 + optIdx)}.{' '}
                        <RubyText html={opt} showFurigana={showFurigana} />
                      </button>
                    );
                  })}
                </div>
                {revealed && (
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                    <RubyText html={q.d} showFurigana={showFurigana} />
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
