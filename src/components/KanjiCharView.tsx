import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  Hash,
  Play,
  Square,
  Undo2,
  Volume2,
} from 'lucide-react';
import {KANJI_CHARS} from '../data';
import type {JlptLevel, KanjiCharItem} from '../types';
import {speakJapanese} from '../utils/tts';

interface Point {
  x: number;
  y: number;
}

type StrokeMap = Record<string, string[]>;

let strokeMapCache: StrokeMap | null = null;
let strokeMapPromise: Promise<StrokeMap> | null = null;

function loadKanjiVGStrokes(): Promise<StrokeMap> {
  if (strokeMapCache) return Promise.resolve(strokeMapCache);
  if (!strokeMapPromise) {
    strokeMapPromise = import('../data/kanjiStrokePaths.json')
      .then((mod) => {
        strokeMapCache = (mod.default ?? mod) as StrokeMap;
        return strokeMapCache;
      })
      .catch(() => ({}));
  }
  return strokeMapPromise;
}

const STROKE_START_RE = /^[Mm]\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/;

function getStrokeStartPoint(pathData: string): Point | null {
  const match = STROKE_START_RE.exec(pathData.trim());
  if (!match) return null;
  const x = Number.parseFloat(match[1]);
  const y = Number.parseFloat(match[2]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    x: Math.max(7, Math.min(102, x)),
    y: Math.max(7, Math.min(102, y)),
  };
}

export function KanjiCharView() {
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState<'ALL' | JlptLevel>('ALL');
  const [selectedChar, setSelectedChar] = useState<string>(KANJI_CHARS[0]?.char || '改');
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [animStep, setAnimStep] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [userStrokes, setUserStrokes] = useState<Point[][]>([]);
  const [strokeMap, setStrokeMap] = useState<StrokeMap | null>(strokeMapCache);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const detailPanelRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<boolean>(false);
  const activeStrokeRef = useRef<Point[]>([]);

  // Lazy-load authentic KanjiVG vector stroke paths on mount
  useEffect(() => {
    let active = true;
    if (!strokeMap) {
      void loadKanjiVGStrokes().then((map) => {
        if (active) setStrokeMap(map);
      });
    }
    return () => {
      active = false;
    };
  }, [strokeMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KANJI_CHARS.filter((k) => {
      if (level !== 'ALL' && k.lv !== level) return false;
      if (!q) return true;
      return (
        k.char.includes(q) ||
        k.meaning.toLowerCase().includes(q) ||
        k.onyomi.some((o) => o.toLowerCase().includes(q)) ||
        k.kunyomi.some((ku) => ku.toLowerCase().includes(q))
      );
    });
  }, [search, level]);

  const current: KanjiCharItem =
    KANJI_CHARS.find((k) => k.char === selectedChar) || KANJI_CHARS[0];

  const currentFilteredIdx = useMemo(
    () => filtered.findIndex((k) => k.char === current.char),
    [filtered, current.char]
  );

  // Validate stroke path count strictly against declared stroke count before enabling animation
  const validStrokePaths = useMemo(() => {
    const paths = strokeMap?.[current.char];
    if (!Array.isArray(paths) || paths.length === 0) return [];
    return paths.length === current.strokes ? paths : [];
  }, [strokeMap, current.char, current.strokes]);

  const strokeStartPoints = useMemo(
    () => validStrokePaths.map((d) => getStrokeStartPoint(d)),
    [validStrokePaths]
  );

  const handleSelectKanji = (char: string) => {
    setSelectedChar(char);
    setMobileShowDetail(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        window.scrollTo({top: 0, behavior: 'smooth'});
      });
    }
  };

  const stepFilteredKanji = (delta: number) => {
    if (filtered.length === 0) return;
    const baseIdx = currentFilteredIdx >= 0 ? currentFilteredIdx : 0;
    const nextIdx = (baseIdx + delta + filtered.length) % filtered.length;
    setSelectedChar(filtered[nextIdx].char);
  };

  // Clear canvas strokes when switching kanji
  useEffect(() => {
    setUserStrokes([]);
    setAnimStep(-1);
    setIsPlaying(false);
  }, [current.char]);

  // Step-by-step stroke order auto-playback
  useEffect(() => {
    if (!isPlaying || animStep < 0) return;
    if (animStep >= validStrokePaths.length) {
      const t = window.setTimeout(() => {
        setIsPlaying(false);
        setAnimStep(-1);
      }, 900);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setAnimStep((s) => s + 1), 460);
    return () => window.clearTimeout(t);
  }, [isPlaying, animStep, validStrokePaths.length]);

  const togglePlayStrokeOrder = () => {
    if (isPlaying) {
      setIsPlaying(false);
      setAnimStep(-1);
    } else {
      setAnimStep(0);
      setIsPlaying(true);
    }
  };

  // Redraw canvas whenever userStrokes change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 7;

    for (const stroke of userStrokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x, stroke[i].y);
      }
      ctx.stroke();
    }
  }, [userStrokes]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPos(e);
    activeStrokeRef.current = [pt];
    setUserStrokes((prev) => [...prev, [pt]]);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getPos(e);
    activeStrokeRef.current = [...activeStrokeRef.current, pt];
    setUserStrokes((prev) => {
      if (prev.length === 0) return [[pt]];
      const copy = [...prev];
      copy[copy.length - 1] = activeStrokeRef.current;
      return copy;
    });
  };

  const onPointerUp = () => {
    drawingRef.current = false;
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Left: Single-Kanji Picker (hidden on mobile while viewing a kanji detail) */}
      <div
        className={`${
          mobileShowDetail ? 'hidden lg:block' : 'block'
        } rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Kanji Per Karakter (<span className="jp">漢字単字</span>)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {KANJI_CHARS.length} kanji tunggal N3 &amp; N2 dengan urutan goresan KanjiVG
            </p>
          </div>
          <select
            aria-label="Filter level kanji tunggal"
            value={level}
            onChange={(e) => setLevel(e.target.value as 'ALL' | JlptLevel)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Semua ({KANJI_CHARS.length})</option>
            <option value="N2">N2 ({KANJI_CHARS.filter((k) => k.lv === 'N2').length})</option>
            <option value="N3">N3 ({KANJI_CHARS.filter((k) => k.lv === 'N3').length})</option>
          </select>
        </div>

        {/* Mobile quick-open bar for currently selected kanji */}
        <button
          type="button"
          onClick={() => handleSelectKanji(current.char)}
          className="mt-3 flex w-full items-center justify-between rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-left text-xs font-semibold text-sky-800 transition hover:bg-sky-100 lg:hidden dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
        >
          <span>
            Ketuk kanji di bawah, atau buka urutan{' '}
            <span className="jp text-sm font-bold">{current.char}</span> ({current.strokes} goresan)
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </button>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kanji, arti, atau on/kunyomi..."
          className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />

        <div className="mt-3 grid max-h-[60vh] grid-cols-5 gap-2 overflow-y-auto pr-1 lg:max-h-[420px]">
          {filtered.map((k) => {
            const active = k.char === current.char;
            return (
              <button
                key={k.char}
                type="button"
                onClick={() => handleSelectKanji(k.char)}
                className={`flex flex-col items-center justify-center rounded-lg border py-2.5 transition ${
                  active
                    ? 'border-sky-500 bg-sky-50 text-sky-800 dark:border-sky-400 dark:bg-sky-500/15 dark:text-sky-200'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="jp text-2xl font-bold">{k.char}</span>
                <span className="mt-0.5 text-[10px] text-slate-500 tabular dark:text-slate-400">
                  {k.lv} · {k.strokes}画
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Kanji Details + Interactive Writing Canvas */}
      <div
        ref={detailPanelRef}
        className={`${
          mobileShowDetail ? 'block' : 'hidden lg:block'
        } space-y-4 lg:col-span-7`}
      >
        {/* Mobile Back & Prev/Next Bar */}
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileShowDetail(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Daftar Kanji ({filtered.length})</span>
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepFilteredKanji(-1)}
              aria-label="Kanji sebelumnya"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => stepFilteredKanji(1)}
              aria-label="Kanji berikutnya"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="jp flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-4xl font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                {current.char}
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {current.lv} · {current.strokes} Goresan · Radikal {current.radical}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                  {current.meaning}
                </h3>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span>
                    <strong className="text-slate-500 dark:text-slate-400">Onyomi: </strong>
                    <span className="jp font-semibold text-sky-700 dark:text-sky-400">
                      {current.onyomi.join('、') || '—'}
                    </span>
                  </span>
                  <span>
                    <strong className="text-slate-500 dark:text-slate-400">Kunyomi: </strong>
                    <span className="jp font-semibold text-emerald-700 dark:text-emerald-400">
                      {current.kunyomi.join('、') || '—'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => speakJapanese(current.compounds[0]?.word || current.char)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Volume2 className="h-3.5 w-3.5 text-sky-600" />
              <span>Dengar Contoh</span>
            </button>
          </div>

          {/* Interactive Stroke-Order & Canvas Pad */}
          <div className="mt-4 grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Kanvas &amp; Urutan Goresan
                </span>
                <span className="text-slate-500 tabular dark:text-slate-400">
                  {animStep >= 0
                    ? `Langkah ${Math.min(animStep + 1, validStrokePaths.length)} / ${validStrokePaths.length}`
                    : `Goresan: ${userStrokes.length} / ${current.strokes}`}
                </span>
              </div>

              <div className="relative mx-auto aspect-square w-full max-w-[260px] overflow-hidden rounded-xl border border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                {/* Crosshair Grid (十字線) + KanjiVG Native 109x109 Vector Stroke Guide */}
                <svg
                  viewBox="0 0 109 109"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="#cbd5e1" strokeDasharray="3 3" strokeWidth="0.65" />
                  <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="#cbd5e1" strokeDasharray="3 3" strokeWidth="0.65" />
                  {showGuide && validStrokePaths.length > 0 && (
                    <g opacity="0.28">
                      {validStrokePaths.map((d, idx) => (
                        <path
                          key={`guide-${idx}`}
                          d={d}
                          fill="none"
                          stroke="#64748b"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>
                  )}
                  {showGuide && validStrokePaths.length === 0 && (
                    <text
                      x="54.5"
                      y="84"
                      textAnchor="middle"
                      fontSize="82"
                      className="jp fill-slate-300/65 dark:fill-slate-700/70"
                    >
                      {current.char}
                    </text>
                  )}
                  {animStep >= 0 &&
                    validStrokePaths.slice(0, animStep + 1).map((d, idx) => (
                      <path
                        key={`anim-${idx}`}
                        d={d}
                        fill="none"
                        stroke={idx === animStep ? '#dc2626' : '#0284c7'}
                        strokeWidth={idx === animStep ? 4.4 : 2.9}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  {/* Numbered stroke start markers (1..N) */}
                  {showNumbers &&
                    validStrokePaths.length > 0 &&
                    strokeStartPoints.map((pt, idx) => {
                      if (!pt) return null;
                      const isActiveStep = animStep === idx;
                      const isCompletedStep = animStep >= 0 && idx < animStep;
                      if (animStep >= 0 && idx > animStep) return null;
                      if (animStep < 0 && !showGuide) return null;
                      return (
                        <g key={`num-${idx}`}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActiveStep ? 4.8 : 3.8}
                            fill={isActiveStep ? '#dc2626' : isCompletedStep ? '#0284c7' : '#334155'}
                            fillOpacity={isActiveStep ? 0.96 : 0.88}
                            stroke="#ffffff"
                            strokeOpacity={0.55}
                            strokeWidth="0.6"
                          />
                          <text
                            x={pt.x}
                            y={pt.y + 1.5}
                            textAnchor="middle"
                            fontSize={isActiveStep ? '5.2' : '4.4'}
                            fontWeight="700"
                            fill="#ffffff"
                          >
                            {idx + 1}
                          </text>
                        </g>
                      );
                    })}
                </svg>

                {/* Drawing Canvas */}
                <canvas
                  ref={canvasRef}
                  width={260}
                  height={260}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  aria-label={`Kanvas latihan menulis kanji ${current.char}`}
                  className="relative z-10 h-full w-full touch-none cursor-crosshair"
                />
              </div>

              <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                {validStrokePaths.length > 0 && (
                  <button
                    type="button"
                    onClick={togglePlayStrokeOrder}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white ${
                      isPlaying ? 'bg-rose-600 hover:bg-rose-700' : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    {isPlaying ? <Square className="h-3 w-3" /> : <Play className="h-3.5 w-3.5" />}
                    <span>
                      {isPlaying
                        ? `Stop (${Math.min(animStep + 1, validStrokePaths.length)}/${validStrokePaths.length})`
                        : 'Putar Urutan'}
                    </span>
                  </button>
                )}
                {validStrokePaths.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowNumbers((n) => !n)}
                    aria-pressed={showNumbers}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      showNumbers
                        ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Hash className="h-3.5 w-3.5" />
                    <span>Nomor</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuide((g) => !g)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {showGuide ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showGuide ? 'Sembunyi' : 'Panduan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUserStrokes((prev) => prev.slice(0, -1))}
                  disabled={userStrokes.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                  aria-label="Undo goresan terakhir"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setUserStrokes([])}
                  disabled={userStrokes.length === 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                  aria-label="Hapus semua goresan"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Bersihkan</span>
                </button>
              </div>

              {/* Interactive step-by-step stroke selector */}
              {validStrokePaths.length > 0 && (
                <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Pilih langkah goresan:</span>
                    {animStep >= 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setAnimStep(-1);
                        }}
                        className="font-semibold text-sky-700 hover:underline dark:text-sky-400"
                      >
                        Tampil Semua
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {validStrokePaths.map((_, idx) => {
                      const active = animStep === idx;
                      const done = animStep >= 0 && idx < animStep;
                      return (
                        <button
                          key={`step-${idx}`}
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            setAnimStep(idx);
                          }}
                          aria-label={`Lihat goresan ke-${idx + 1}`}
                          aria-pressed={active}
                          className={`h-7 min-w-7 rounded-md px-1.5 text-xs font-semibold tabular transition ${
                            active
                              ? 'bg-rose-600 text-white'
                              : done
                                ? 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200'
                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Derived Compounds (熟語) */}
            <div className="sm:col-span-6">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-700 uppercase dark:text-slate-300">
                  Kata Turunan (<span className="jp">熟語</span>)
                </h4>
              </div>

              <div className="mt-2.5 space-y-2">
                {current.compounds.map((c) => (
                  <div
                    key={c.word}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-800"
                  >
                    <div>
                      <div className="jp text-base font-bold text-slate-900 dark:text-white">
                        {c.word}{' '}
                        <span className="text-xs font-normal text-sky-700 dark:text-sky-400">
                          （{c.reading}）
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">{c.meaning}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakJapanese(c.word)}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label={`Putar audio ${c.word}`}
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Tips: Ketuk <strong>Putar Urutan</strong> atau angka langkah <strong>1–{current.strokes}</strong> untuk melihat tiap goresan secara berurutan, lalu latih langsung di kanvas.
              </p>

              <p className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
                Data urutan goresan bersumber dari{' '}
                <a
                  href="https://kanjivg.tagaini.net/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-slate-600 dark:hover:text-slate-300"
                >
                  KanjiVG
                </a>{' '}
                (Copyright Ulrich Apel, lisensi{' '}
                <a
                  href="https://creativecommons.org/licenses/by-sa/3.0/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-slate-600 dark:hover:text-slate-300"
                >
                  CC BY-SA 3.0
                </a>
                ).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
