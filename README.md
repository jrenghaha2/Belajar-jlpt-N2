# N2 Jago — Persiapan JLPT N2 & N3 Offline

Aplikasi web progresif (PWA) untuk belajar JLPT N2 dan N3 secara offline maupun tersinkronisasi lintas perangkat lewat Firebase Auth & Firestore.

## Fitur Utama
- **Flashcard SRS (SM-2)**: 1.007 Kosakata Kanji, 368 Kotoba, 180 pola Bunpou, filter multi-status, deteksi leech, suspend kartu, catatan pribadi, dan deck buatan sendiri (impor CSV/TSV & ekspor Anki).
- **Kanji Per Karakter**: 402 karakter inti dengan animasi urutan goresan KanjiVG dan kanvas tulis.
- **Format Resmi JLPT N2 & Jebakan N2**: 語形成 (pembentukan kata), 文章の文法 (cloze wacana), 用法 (pemakaian kata), 言い換え (sinonim), 60 kata kerja majemuk, 24 pasang kanji mirip, 84 onomatope, dan 14 grup grammar kontras.
- **Dokkai & Choukai**: 34 bacaan 5 format JLPT dengan mode stabilo & timer kecepatan; 36 soal listening 4 tipe dengan audio dua suara yang bisa diunduh untuk mode offline.
- **Mock Exam (120 / 180 Poin) & Kuis 5 Model**: Penilaian terpisah per bagian, proteksi draf lokal otomatis (`Lanjutkan ujian`) dengan TTL 24 jam, dan pembaruan PWA berbasis konfirmasi pengguna agar tidak memutus sesi aktif.
- **Sinkronisasi Cloud & Backup JSON**: Sinkronisasi LWW + tombstone ke Firestore dengan aturan keamanan tervalidasi, ditambah ekspor/impor backup JSON lokal.

## Menjalankan Lokal
```bash
npm install
npm run dev
```

## Pengujian & Verifikasi
```bash
# Typecheck + ESLint (src + firestore.rules)
npm run lint

# Unit test logika & integritas data
npm run test

# Tes komponen UI (Vitest + Testing Library)
npm run test:ui

# Tes aturan keamanan Firestore pada Emulator
npx firebase-tools emulators:exec --only firestore --project demo-n2-jago-emulator "npm run test:emulator"

# Build produksi & PWA
npm run build

# Tes E2E offline PWA (setelah npm run build)
npm run test:e2e

# Verifikasi furigana (Lindera / UniDic)
npm run furigana:verify
```

## Catatan Dependensi
- **TypeScript (`^5.8.3`, diturunkan dari `^7.0.2`)**: `typescript-eslint` v8 secara eksplisit membatasi rentang peer ke `typescript >=4.8.4 <6.1.0` dan melempar galat pada TypeScript 7.0 (`tsgo`). Versi `^5.8.3` (terpasang `5.9.x`) menjaga kompatibilitas penuh antara `tsc --noEmit --strict`, `typescript-eslint`, `vite`, dan `vitest`.
- **Override `eslint-plugin-jsx-a11y` → `eslint: "$eslint"`**: rilis terbaru `eslint-plugin-jsx-a11y` (`6.10.2`) masih mendeklarasikan `peerDependencies.eslint` sampai `^9`, padahal berjalan bersih pada ESLint 10 dengan flat config. Override terdokumentasi di `package.json` mencegah galat `ERESOLVE` saat menjalankan `npm install` tanpa `--legacy-peer-deps`.
- **Override `@grpc/grpc-js` (`>=1.12.6`)**: memastikan versi transitif lama dari dependensi tooling tidak terpasang.
- **Lockfile tunggal (`bun.lock`)**: seluruh tooling build/lint/test (termasuk `@testing-library/dom` dan `@playwright/cli`) dideklarasikan di `devDependencies` dan dikunci di `bun.lock` (`bun install --frozen-lockfile` di CI).

## Konfigurasi Lingkungan
Lihat `.env.example` untuk variabel opsional (`VITE_BASE_PATH` untuk deployment subpath seperti GitHub Pages). Aplikasi berjalan sepenuhnya di sisi klien tanpa membutuhkan kunci API LLM eksternal.
