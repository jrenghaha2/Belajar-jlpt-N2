import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Eraser, Eye, EyeOff, Play, RotateCcw, Undo2, Volume2} from 'lucide-react';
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

export function KanjiCharView() {
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState<'ALL' | JlptLevel>('ALL');
  const [selectedChar, setSelectedChar] = useState<string>(KANJI_CHARS[0]?.char || '改');
  const [showGuide, setShowGuide] = useState(true);
  const [animStep, setAnimStep] = useState<number>(-1);
  const [userStrokes, setUserStrokes] = useState<Point[][]>([]);
  const [strokeMap, setStrokeMap] = useState<StrokeMap | null>(strokeMapCache);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

  // Validate stroke path count strictly against declared stroke count before enabling animation
  const validStrokePaths = useMemo(() => {
    const paths = strokeMap?.[current.char];
    if (!Array.isArray(paths) || paths.length === 0) return [];
    return paths.length === current.strokes ? paths : [];
  }, [strokeMap, current.char, current.strokes]);

  // Clear canvas strokes when switching kanji
  useEffect(() => {
    setUserStrokes([]);
    setAnimStep(-1);
  }, [current.char]);

  // Step-by-step stroke order playback
  useEffect(() => {
    if (animStep < 0) return;
    if (animStep >= validStrokePaths.length) {
      const t = window.setTimeout(() => setAnimStep(-1), 900);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setAnimStep((s) => s + 1), 420);
    return () => window.clearTimeout(t);
  }, [animStep, validStrokePaths.length]);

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
      {/* Left: Single-Kanji Picker */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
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

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kanji, arti, atau on/kunyomi..."
          className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />

        <div className="mt-3 grid max-h-[420px] grid-cols-5 gap-2 overflow-y-auto pr-1">
          {filtered.map((k) => {
            const active = k.char === current.char;
            return (
              <button
                key={k.char}
                type="button"
                onClick={() => setSelectedChar(k.char)}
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
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="jp flex h-16 w-16 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-4xl font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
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
                  Kanvas Latihan Tulis
                </span>
                <span className="text-slate-500 tabular dark:text-slate-400">
                  Goresan: {userStrokes.length} / {current.strokes}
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
                        strokeWidth={idx === animStep ? 4.2 : 2.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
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
                    onClick={() => setAnimStep(0)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>
                      {animStep >= 0
                        ? `Goresan ${Math.min(animStep + 1, validStrokePaths.length)}/${validStrokePaths.length}`
                        : 'Urutan Goresan'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuide((g) => !g)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {showGuide ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showGuide ? 'Sembunyi Panduan' : 'Tampil Panduan'}</span>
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
            </div>

            {/* Derived Compounds (熟語) */}
            <div className="sm:col-span-6">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-700 uppercase dark:text-slate-300">
                  Kata Turunan (<span className="jp">熟語</span>)
                </h4>
                {animStep >= 0 && (
                  <button
                    type="button"
                    onClick={() => setAnimStep(-1)}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-600"
                  >
                    <RotateCcw className="h-3 w-3" /> Stop animasi
                  </button>
                )}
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
                Tips: Tulis di kanvas menggunakan mouse atau sentuhan jari, lalu klik{' '}
                <strong>Urutan Goresan</strong> untuk mengecek arah tarikan dari kiri-atas ke kanan-bawah.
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
