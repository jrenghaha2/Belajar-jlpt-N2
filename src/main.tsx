import React from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  registerSW({immediate: true});
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  {error: Error | null}
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {error: null};
  }

  static getDerivedStateFromError(error: Error) {
    return {error};
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
        <div
          role="alert"
          className="w-full max-w-md space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-lg dark:border-rose-800 dark:bg-slate-900"
        >
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Terjadi Kendala Aplikasi
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Aplikasi mengalami kendala saat memproses tampilan. Data belajarmu tetap aman di
            penyimpanan lokal. Muat ulang halaman untuk melanjutkan.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            Muat Ulang Halaman
          </button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
