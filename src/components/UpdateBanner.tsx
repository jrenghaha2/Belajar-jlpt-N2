import {RefreshCw, X} from 'lucide-react';

export function UpdateBanner({
  available,
  suppressed,
  onUpdate,
  onDismiss,
}: {
  available: boolean;
  suppressed: boolean;
  onUpdate: () => void;
  onDismiss?: () => void;
}) {
  if (!available || suppressed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 rounded-2xl border border-sky-300 bg-sky-50/95 p-3.5 text-sm text-sky-950 shadow-sm dark:border-sky-700/70 dark:bg-sky-950/60 dark:text-sky-100"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <div className="space-y-0.5">
            <p className="font-bold">Pembaruan tersedia</p>
            <p className="text-xs leading-relaxed text-sky-900 dark:text-sky-200">
              Versi terbaru N2 Jago siap dipasang. Klik perbarui untuk memuat ulang tanpa menghilangkan progres belajarmu.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onUpdate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-sky-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Perbarui Sekarang</span>
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Tunda pembaruan aplikasi"
              className="rounded-lg border border-sky-300 bg-white/80 p-1.5 text-sky-800 transition hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-900/50 dark:text-sky-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
