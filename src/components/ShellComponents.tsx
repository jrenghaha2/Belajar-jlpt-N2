import React, {useRef, useState} from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  FileJson,
  Flame,
  GraduationCap,
  Home,
  Languages,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Upload,
  User,
  WifiOff,
  X,
  AlertCircle,
} from 'lucide-react';
import type {User as FirebaseUser} from 'firebase/auth';
import type {AppState, MainTab, UserProfile} from '../types';
import type {ToastMessage} from '../hooks/useToast';
import type {CloudSyncStatus} from '../hooks/useFirebaseSync';
import {CURRICULUM_COUNTS} from '../data/curriculumMeta';
import {sanitizeRubyHtml} from '../utils/ruby';
import {formatSyncError} from '../utils/cloudSync';

export function RubyText({
  html,
  showFurigana = true,
  className = '',
}: {
  html: string;
  showFurigana?: boolean;
  className?: string;
}) {
  const safeHtml = sanitizeRubyHtml(html);
  return (
    <span
      lang="ja"
      className={`jp ${showFurigana ? '' : 'nf'} ${className}`}
      dangerouslySetInnerHTML={{__html: safeHtml}}
    />
  );
}

const NAV_ITEMS: {id: MainTab; label: string; icon: React.ComponentType<{className?: string}>}[] = [
  {id: 'home', label: 'Beranda', icon: Home},
  {id: 'learn', label: 'Belajar', icon: BookOpen},
  {id: 'practice', label: 'Latihan & Ujian', icon: GraduationCap},
  {id: 'analytics', label: 'Progres', icon: BarChart3},
];

export function Header({
  activeTab,
  onTabChange,
  state,
  dark,
  onToggleTheme,
  onOpenFurigana,
  onOpenBackup,
  onOpenProfile,
  canInstall,
  onInstall,
  isOnline,
  firebaseUser,
  syncStatus,
  onSignInGoogle,
}: {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  state: AppState;
  dark: boolean;
  onToggleTheme: () => void;
  onOpenFurigana: () => void;
  onOpenBackup: () => void;
  onOpenProfile: () => void;
  canInstall: boolean;
  onInstall: () => void;
  isOnline: boolean;
  firebaseUser: FirebaseUser | null;
  syncStatus: CloudSyncStatus;
  onSignInGoogle: () => void;
}) {
  const displayName = state.profile?.displayName || firebaseUser?.displayName || 'Pembelajar N2';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'N';
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-rose-200/45 bg-white/70 backdrop-blur-md shadow-[0_1px_12px_rgba(15,23,42,0.04)] dark:border-slate-700/50 dark:bg-slate-900/72">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4">
        {/* Zone 1: Brand */}
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className="flex items-center gap-2.5 text-left focus:outline-none"
          aria-label="N2 Jago Beranda"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-extrabold tracking-tight text-sky-400 dark:bg-sky-600 dark:text-white">
            N2
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              N2 Jago
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block dark:text-slate-400">
              JLPT N2 · N3 Prep
            </span>
          </div>
        </button>

        {/* Zone 2: Primary Desktop Navigation */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utility Actions */}
        <div className="flex items-center gap-1.5">
          {!isOnline && (
            <span
              className="flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
              title="Mode Offline Aktif"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}

          <div
            className="hidden items-center gap-2 border-r border-slate-200 pr-2.5 text-xs font-semibold text-slate-700 tabular sm:flex dark:border-slate-700 dark:text-slate-200"
            title="Streak belajar & total XP"
          >
            <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Flame className="h-3.5 w-3.5" />
              {state.streak}h
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>{state.xp.toLocaleString('id-ID')} XP</span>
          </div>

          {canInstall && (
            <button
              type="button"
              onClick={onInstall}
              className="flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
              aria-label="Install aplikasi N2 Jago"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenFurigana}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Pengaturan Furigana"
            aria-label="Pengaturan Furigana"
          >
            <Languages className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenBackup}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Backup & Restore JSON"
            aria-label="Backup dan Restore JSON"
          >
            <FileJson className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            title={dark ? 'Mode Terang' : 'Mode Gelap'}
            aria-label={dark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!firebaseUser && (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25"
              title="Login Google untuk sinkronisasi progres via Firebase"
              aria-label="Login Google untuk sinkronisasi cloud"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Login</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            title={
              firebaseUser
                ? `Cloud Sync Aktif (${firebaseUser.email || displayName})`
                : `Profil: ${displayName}`
            }
            aria-label="Profil & Sinkronisasi Cloud"
          >
            {firebaseUser?.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                style={{backgroundColor: state.profile?.avatarColor || '#0284c7'}}
              >
                {initial}
              </span>
            )}
            <span className="hidden max-w-[84px] truncate lg:inline">
              {displayName}
            </span>
            {firebaseUser && (
              <span className="flex items-center" aria-hidden="true">
                {syncStatus === 'syncing' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" />
                ) : syncStatus === 'error' ? (
                  <CloudOff className="h-3.5 w-3.5 text-rose-500" />
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-emerald-500" />
                )}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  activeTab,
  onTabChange,
}: {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
}) {
  return (
    <nav
      aria-label="Navigasi seluler"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-rose-200/45 bg-white/78 backdrop-blur-md md:hidden dark:border-slate-700/50 dark:bg-slate-900/78"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function FuriganaModal({
  open,
  onClose,
  furigana,
  onUpdate,
}: {
  open: boolean;
  onClose: () => void;
  furigana: AppState['furigana'];
  onUpdate: (patch: Partial<AppState['furigana']>) => void;
}) {
  if (!open) return null;
  const rows: {key: keyof AppState['furigana']; label: string; desc: string}[] = [
    {key: 'flashcards', label: 'Flashcard SRS', desc: 'Tampilkan cara baca pada kartu depan/belakang'},
    {
      key: 'examples',
      label: 'Pola Bunpou & Contoh Kalimat',
      desc: `Furigana pada pola Bunpou, ${CURRICULUM_COUNTS.kanjiVocab} Kanji, ${CURRICULUM_COUNTS.kotoba} Kotoba & ${CURRICULUM_COUNTS.onomatopoeia} Onomatope`,
    },
    {
      key: 'dokkai',
      label: 'Bacaan Dokkai',
      desc: `Furigana pada ${CURRICULUM_COUNTS.dokkaiPassages} teks bacaan N2`,
    },
    {key: 'quiz', label: 'Kuis & Pembahasan', desc: 'Bantuan bacaan pada soal kuis & pembahasan'},
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="furi-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2 id="furi-title" className="text-base font-bold text-slate-900 dark:text-white">
            Pengaturan Furigana (<span lang="ja" className="jp">振り仮名</span>)
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {rows.map((r) => (
            <div
              key={r.key}
              className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
            >
              <label htmlFor={`furi-${r.key}`} className="flex-1 cursor-pointer">
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                  {r.label}
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{r.desc}</span>
              </label>
              <input
                id={`furi-${r.key}`}
                type="checkbox"
                checked={furigana[r.key]}
                onChange={(e) => onUpdate({[r.key]: e.target.checked})}
                className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}

export function RestoreModal({
  open,
  onClose,
  state,
  onRestore,
  notify,
}: {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onRestore: (raw: unknown, mode: 'merge' | 'replace') => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [parsedPreview, setParsedPreview] = useState<{
    raw: unknown;
    fileName: string;
    xp: number;
    streak: number;
    srsCount: number;
    masteredCount: number;
    hardCount: number;
    mergedMasteredCount: number;
    mergedHardCount: number;
  } | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  if (!open) return null;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `n2-jago-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('File backup JSON berhasil diunduh.', 'success');
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Ukuran file terlalu besar (maksimal 2 MB).', 'error');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') throw new Error('Format JSON tidak valid');
      const obj = parsed as Record<string, unknown>;
      const incMastered = [
        ...(Array.isArray(obj.masteredKanji) ? obj.masteredKanji : []),
        ...(Array.isArray(obj.masteredKotoba) ? obj.masteredKotoba : []),
        ...(Array.isArray(obj.mk) ? obj.mk : []),
      ].filter((x): x is string => typeof x === 'string');
      const incHard = [
        ...(Array.isArray(obj.hardKanji) ? obj.hardKanji : []),
        ...(Array.isArray(obj.hardKotoba) ? obj.hardKotoba : []),
        ...(Array.isArray(obj.hk) ? obj.hk : []),
      ].filter((x): x is string => typeof x === 'string');
      const curMastered = [...state.masteredKanji, ...state.masteredKotoba];
      const curHard = [...state.hardKanji, ...state.hardKotoba];

      setParsedPreview({
        raw: parsed,
        fileName: file.name,
        xp: typeof obj.xp === 'number' ? obj.xp : 0,
        streak: typeof obj.streak === 'number' ? obj.streak : 0,
        srsCount:
          obj.srs && typeof obj.srs === 'object'
            ? Object.keys(obj.srs as object).length
            : incMastered.length,
        masteredCount: new Set(incMastered).size,
        hardCount: new Set(incHard).size,
        mergedMasteredCount: new Set([...curMastered, ...incMastered]).size,
        mergedHardCount: new Set([...curHard, ...incHard]).size,
      });
      setConfirmReplace(false);
    } catch {
      notify('File JSON rusak atau tidak sesuai format backup N2 Jago.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2 id="backup-title" className="text-base font-bold text-slate-900 dark:text-white">
            Backup &amp; Restore Data
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Semua penyimpanan divalidasi otomatis dengan verifikasi baca-ulang. Unduh backup JSON secara
          berkala untuk memindahkan progres ke perangkat lain (mendukung format v1 dan v2).
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Download className="h-4 w-4 text-sky-600" />
            Unduh Backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4 text-emerald-600" />
            Pilih File JSON
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
        </div>

        {parsedPreview && (
          <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50/70 p-3.5 dark:border-sky-500/30 dark:bg-sky-500/10">
            <div className="text-xs font-semibold text-sky-900 dark:text-sky-200">
              File Backup Valid: {parsedPreview.fileName}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg bg-white/80 p-2.5 text-[11px] tabular dark:bg-slate-900/70">
              <div>
                <div className="text-slate-400">Di File Backup</div>
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {parsedPreview.xp.toLocaleString('id-ID')} XP · {parsedPreview.streak}h
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  {parsedPreview.masteredCount} hafal · {parsedPreview.hardCount} sulit
                </div>
              </div>
              <div>
                <div className="text-slate-400">Hasil Jika Digabung</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {Math.max(state.xp, parsedPreview.xp).toLocaleString('id-ID')} XP
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  {parsedPreview.mergedMasteredCount} hafal · {parsedPreview.mergedHardCount} sulit
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onRestore(parsedPreview.raw, 'merge');
                  setParsedPreview(null);
                  onClose();
                }}
                className="w-full rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Gabungkan (Ambil XP &amp; Streak Tertinggi + Gabung Kartu)
              </button>

              {!confirmReplace ? (
                <button
                  type="button"
                  onClick={() => setConfirmReplace(true)}
                  className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-900 dark:text-rose-400"
                >
                  Timpa Seluruh Data Saat Ini...
                </button>
              ) : (
                <div className="rounded-lg border border-rose-300 bg-rose-50 p-2.5 dark:border-rose-500/40 dark:bg-rose-500/10">
                  <p className="text-xs font-medium text-rose-800 dark:text-rose-200">
                    Konfirmasi: Semua progres lokal saat ini akan diganti dengan isi file backup.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onRestore(parsedPreview.raw, 'replace');
                        setParsedPreview(null);
                        setConfirmReplace(false);
                        onClose();
                      }}
                      className="flex-1 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Ya, Timpa Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReplace(false)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ToastHost({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 md:bottom-5"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-lg ${
            t.tone === 'error'
              ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950 dark:text-rose-100'
              : t.tone === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950 dark:text-emerald-100'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
          }`}
        >
          {t.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span className="flex-1">{t.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="opacity-60 hover:opacity-100"
            aria-label="Tutup notifikasi"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

const AVATAR_COLORS = ['#0284c7', '#4f46e5', '#059669', '#d97706', '#e11d48', '#7c3aed'];

export function ProfileModal({
  open,
  onClose,
  profile,
  onSave,
  firebaseUser,
  authReady,
  syncStatus,
  lastSyncedAt,
  syncError,
  onSignInGoogle,
  onSignOut,
  onSyncNow,
}: {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onSave: (patch: Partial<UserProfile>) => void;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}) {
  if (!open) return null;

  return (
    <ProfileModalContent
      key={`${profile.displayName}|${profile.avatarColor}`}
      onClose={onClose}
      profile={profile}
      onSave={onSave}
      firebaseUser={firebaseUser}
      authReady={authReady}
      syncStatus={syncStatus}
      lastSyncedAt={lastSyncedAt}
      syncError={syncError}
      onSignInGoogle={onSignInGoogle}
      onSignOut={onSignOut}
      onSyncNow={onSyncNow}
    />
  );
}

function ProfileModalContent({
  onClose,
  profile,
  onSave,
  firebaseUser,
  authReady,
  syncStatus,
  lastSyncedAt,
  syncError,
  onSignInGoogle,
  onSignOut,
  onSyncNow,
}: {
  onClose: () => void;
  profile: UserProfile;
  onSave: (patch: Partial<UserProfile>) => void;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}) {
  const [name, setName] = useState(profile.displayName);
  const [color, setColor] = useState(profile.avatarColor);

  const initial = (name || 'N').trim().charAt(0).toUpperCase() || 'N';
  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2
            id="profile-modal-title"
            className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white"
          >
            <User className="h-4 w-4 text-sky-600" />
            <span>Akun &amp; Sinkronisasi Cloud</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Firebase Cloud Sync Section */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Cloud className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>Sinkronisasi Firebase</span>
            </div>
            {firebaseUser && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                  syncStatus === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : syncStatus === 'syncing'
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {syncStatus === 'syncing' ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Menyinkronkan...</span>
                  </>
                ) : syncStatus === 'error' ? (
                  <>
                    <CloudOff className="h-3 w-3" />
                    <span>Gagal Sync</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Tersinkron{formattedSyncTime ? ` · ${formattedSyncTime}` : ''}</span>
                  </>
                )}
              </span>
            )}
          </div>

          {!authReady ? (
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Memeriksa sesi akun...</span>
            </div>
          ) : !firebaseUser ? (
            <div className="mt-2.5 space-y-3">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Login dengan Google untuk menyinkronkan otomatis seluruh progres SRS, XP, streak,
                hafalan kanji/kotoba/onomatope, bunpou, dan deck kustom antar perangkat.
              </p>
              <button
                type="button"
                onClick={onSignInGoogle}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Login dengan Google</span>
              </button>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="flex items-center gap-2.5">
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={firebaseUser.displayName || 'Akun Google'}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{backgroundColor: color}}
                  >
                    {initial}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {firebaseUser.displayName || 'Pengguna Google'}
                  </div>
                  <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {firebaseUser.email}
                  </div>
                </div>
              </div>

              {(() => {
                const formattedError = formatSyncError(syncError);
                if (!formattedError) return null;
                return (
                  <div
                    role="alert"
                    className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <div className="font-semibold">{formattedError.summary}</div>
                    <p className="leading-relaxed opacity-90">{formattedError.hint}</p>
                    {formattedError.diagnostic && (
                      <div className="break-words pt-0.5 font-mono text-[10px] opacity-75">
                        Detail: {formattedError.diagnostic}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncStatus === 'syncing'}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  <span>Sync Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Local Learner Profile Editor */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({displayName: name, avatarColor: color});
            onClose();
          }}
          className="mt-4 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-extrabold text-white"
              style={{backgroundColor: color}}
            >
              {initial}
            </div>
            <div className="flex-1">
              <label
                htmlFor="profile-name-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nama Tampilan
              </label>
              <input
                id="profile-name-input"
                type="text"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama kamu..."
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Warna Avatar
            </div>
            <div className="mt-2 flex items-center gap-2">
              {AVATAR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  className={`h-7 w-7 rounded-full transition ${
                    color === hex ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white' : ''
                  }`}
                  style={{backgroundColor: hex}}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
            >
              Simpan Profil
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
