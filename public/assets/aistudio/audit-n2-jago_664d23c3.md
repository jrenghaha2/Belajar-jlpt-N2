# Audit Penuh N2 Jago (jlpt-n2-mastery)

Tanggal audit: 6 Desember 2026
Cakupan: seluruh dataset, logika kode inti, Firestore rules, dependensi, build/PWA, aksesibilitas (statis).

---

## 1. Ringkasan

Engineering proyek ini kuat (type-clean, test lulus, rules rapi, sync multi-perangkat teruji). Kelemahan utamanya ada pada **isi belajar**: kunci jawaban bisa ditebak dari panjang opsi, furigana tidak lengkap, ada kesalahan data, dan simulasi ujian tidak valid sebagai prediktor kelulusan. Ada pula risiko kehilangan data yang tersembunyi.

### Hasil pemeriksaan otomatis

| Pemeriksaan | Hasil |
|---|---|
| `tsc --noEmit` (juga `--strict`) | 0 error |
| `npm test` | 34/34 lulus |
| `vite build` | Sukses (precache PWA 2,95 MB) |
| ESLint pada `firestore.rules` | Lolos |
| Stroke KanjiVG vs data | 402/402 ada, jumlah goresan cocok semua |
| Duplikat ID dan field wajib kosong | Tidak ada |
| Bacaan 1.345 kosakata + 1.206 majemuk kanji (silang dengan pykakasi) | 28 selisih, ditinjau manual |
| `npm audit` | 4 "high", semua dari `@grpc/grpc-js` (lihat M7) |
| Tes emulator Firestore | Tidak bisa dijalankan (jar emulator tidak bisa diunduh di sandbox) |

### Koreksi atas penilaian awal

- Penilaian awal menyebut "semua contoh ber-furigana". Itu salah: 45% kanji di kalimat contoh tanpa furigana (T3).
- Penilaian awal menyebut "12 skenario serangan ditest". Yang benar-benar menjalankan rules hanya **3 test emulator**; sisanya mencocokkan teks file rules dengan regex (M4).
- Distribusi posisi kunci (A–D) memang merata, tetapi dokkai dan listening bocor lewat panjang opsi (T1).

---

## 2. Temuan tingkat tinggi

**T1. Kunci jawaban bisa ditebak dari panjang opsi.**
- Dokkai: opsi terpanjang adalah kunci di 52 dari 68 soal (76%).
- Listening: 30 dari 36 soal (83%), dan 100% untuk tipe gaiyou.
- Peluang acak sekitar 25%. Skor dan progres di dua modul ini menggelembung tanpa pemahaman.
- Diagnostik dan latihan (21–23%) normal.

**T2. Simulasi "180 poin" tidak valid sebagai prediktor.**
- Skor dihitung linear dari benar/total.
- Bagian bahasa hanya 15 soal dari bank diagnostik, jadi 1 soal bernilai sekitar 4 poin.
- Bagian membaca hanya 3 bacaan.
- Listening hanya 14 soal (sekitar 4,3 poin per soal).
- Kode menyebutnya "official JLPT scaled score", padahal JLPT asli memakai equating. Satu tebakan beruntung bisa menggeser status lulus.

**T3. Furigana tidak lengkap, padahal UI mengklaim "100% ber-furigana".**
- Klaim ada di `SrsFlashcardView.tsx:692-694`.
- Dari 10.285 kanji di contoh, 4.631 (45%) tanpa ruby, mengenai 1.230 dari 1.820 kalimat.
- Termasuk kanji level N3 (続, 進, 要, 受, 決) dan kata seperti 余地 dan 覚悟.
- Hanya listening yang 100% lengkap.

**T4. Kesalahan konten yang mengajarkan hal salah.**
- 客観的 dibaca きゃっかてき di field `r` dan ruby. Yang benar: きゃっかんてき.
- Enam kata majemuk dipasang pada kanji yang keliru:
  - 壁 → 完璧
  - 穫 → 漁獲
  - 稀 → 希少 dan 希釈
  - 径 → 経路
  - 忍 → 我慢
- 豊穫 bukan kata baku.
- 勃つ muncul di dua deck (`k1073`, `w387`): makna fisiologis, tidak relevan untuk N2, contoh kalimat tidak wajar ("機運が勃つ").
- Cross-check hanya menangkap kesalahan bacaan, bukan makna atau kewajaran kalimat. Jumlah sebenarnya hampir pasti lebih banyak.

**T5. Data lokal yang korup bisa tertimpa diam-diam.**
- `loadAppState` mengembalikan `error`, tetapi `useAppState.ts:34-36` membuangnya dan memakai state default.
- Aksi belajar pertama berikutnya menimpa blob korup tanpa backup dan tanpa pemberitahuan.

---

## 3. Temuan tingkat sedang

- **M1. Cakupan konten.** Kosakata N2 sekitar 1.033 entri. N3 tipis (bunpou 20, kanji tunggal 10, kotoba 0) padahal diiklankan "N2 & N3". Dokkai 68 soal dari 34 bacaan, 16 bacaan hanya 1 soal. Listening 36 soal, tanpa tipe 総合理解.
- **M2. Audio dan offline.** Audio dibuat dari endpoint TTS tidak resmi (`translate.googleapis.com/translate_tts`). MP3 dikecualikan dari precache dan baru di-cache setelah diputar, sehingga fitur "offline" tidak penuh, padahal total audio hanya 5,7 MB.
- **M3. Pengingat belajar** hanya berjalan lewat `setInterval` selagi tab terbuka; bukan notifikasi PWA sungguhan.
- **M4. Sync dan rules.**
  - Payload dipotong diam-diam (`srs` ke 3.000, `customDecks` ke 50) tanpa peringatan dan tanpa penjaga ukuran dokumen 1 MiB.
  - `ensureUserProfileDoc` (read + update) dijalankan di setiap push (tiap 1,2 detik setelah perubahan).
  - Rules hanya memeriksa elemen pertama list, jadi `["a", 12345]` lolos. Klaim "Total Array Guard" berlebihan.
  - Tidak ada App Check.
- **M5. Kualitas kode.**
  - ESLint hanya dipasang untuk file rules; tidak ada aturan React/hooks. Ada `eslint-disable react-hooks/exhaustive-deps` di MockExamView.
  - Tidak ada test UI/E2E.
  - `commit()` menulis ke localStorage dan memanggil `notify` di dalam updater `setState` (updater seharusnya murni).
- **M6.** `getDefaultExamDate` memakai tanggal tetap (5 Juli dan 6 Des): kebetulan benar untuk 2026–2027, salah mulai 2028.
- **M7. Dependensi dan CI.**
  - Keempat "high" di `npm audit` bersumber dari `@grpc/grpc-js` 1.9.16, kode sisi server yang tidak masuk bundle web (hasil grep bundle: 0). Risiko praktis rendah. Saran "fix" npm (firebase@9.14.0) adalah downgrade; abaikan.
  - Audit memakai npm, bukan bun, sehingga versi terselesaikan bisa berbeda dari `bun.lock`.
  - Firebase meminta Node >=24.12, CI memakai Node 22.
  - Tooling build masih di `dependencies`.
- **M8. Aksesibilitas.** Tidak ada atribut `lang="ja"` pada teks Jepang, sehingga pembaca layar membacanya dengan suara Indonesia. Alt gambar dan 106 atribut ARIA sudah baik.

---

## 4. Temuan tingkat rendah

- `RubyText` memakai `dangerouslySetInnerHTML` tanpa sanitizer. Saat ini aman karena hanya data kurasi (deck pengguna dirender sebagai teks).
- 21 soal identik antara diagnostik dan latihan; 48 pasangan topik+tipe berulang.
- Font Google dimuat dari CDN; kunjungan pertama tanpa internet memakai font cadangan.
- Kebersihan repo: nama paket `react-example`; README dan metadata masih menyebut Gemini padahal tidak ada kodenya; folder `.aistudio/` dan `dev-dist/` ikut; 10 import `React` tak terpakai.
- Dua gambar latar sekitar 660 kB masuk precache.

---

## 5. Kelebihan (terverifikasi)

- Kode type-clean dalam mode strict; hanya 2 pemakaian `any`/`console`/TODO.
- Data kanji sangat konsisten: 402 kanji dengan stroke, jumlah goresan, dan bacaan kana yang valid.
- Setiap bunpou punya rumus, nuansa, kesalahan umum, dan pembanding.
- Logika streak, SRS, dan sync (LWW + tombstone) punya unit test yang lulus.
- Rules Firestore rapi untuk allowlist field, kepemilikan, dan timestamp server.
- Fitur lengkap: mistake bank, ekspor Anki, analitik, onomatope, N2 traps.
- Atribusi lisensi KanjiVG tersedia.

---

## 6. Yang tidak bisa diverifikasi

- Perilaku Firestore rules pada emulator (hanya CI Anda yang bisa).
- Tampilan UI, responsivitas, dan kontras warna.
- Kualitas suara audio.
- Kebenaran tata bahasa dan makna seluruh soal (hanya cross-check bacaan otomatis dan heuristik struktur).

---

## 7. Prompt penambal (urut prioritas)

### T1: Bias panjang opsi

```
Di repo N2 Jago, soal di src/data/dokkai.ts dan src/data/listening.ts bocor lewat panjang opsi (opsi terpanjang = kunci di 76% dokkai dan 83% listening). Tulis ulang opsi pengecoh agar panjang dan tingkat detailnya setara dengan kunci, tanpa mengubah makna soal atau kunci. Target: opsi terpanjang unik = kunci maksimal 35% per dataset. Tambahkan test di src/data/dataIntegrity.test.ts yang menghitung rasio itu dan gagal jika lebih dari 35%. Jalankan npm test.
```

### T2: Validitas simulasi ujian

```
Perbaiki validitas simulasi ujian di MockExamView.tsx dan src/utils/jlptScoring.ts: (a) naikkan butir per bagian (bahasa >=40, membaca >=5 bacaan, listening >=25) atau pecah mock menjadi paket 'mini' dan 'penuh'; (b) ganti label 'official/resmi' menjadi 'estimasi' dan tampilkan catatan bahwa JLPT asli memakai equating; (c) tampilkan rentang ketidakpastian skor (mis. ±1 soal setara berapa poin); (d) jangan menandai 'LULUS' jika jumlah butir di bawah ambang. Perbarui jlptScoring.test.ts.
```

### T3: Furigana lengkap

```
Lengkapi furigana: buat scripts/fix-furigana.ts yang membaca semua field *Ruby/ex/ex2/sentenceRuby/ruby, menemukan kanji di luar <ruby>, dan menambahkan ruby dengan bacaan dari analyzer morfologi (mis. kuroshiro + kuromoji atau pykakasi). Hasilkan laporan CSV untuk ditinjau manual, jangan timpa otomatis untuk bacaan ambigu. Tambahkan test dataIntegrity yang gagal bila ada kanji di luar ruby. Jika furigana sengaja dijarangkan, ubah teks '100% ber-furigana' di SrsFlashcardView.tsx baris ~692 menjadi akurat.
```

### T4: Koreksi data

```
Perbaiki data: (1) k1055 客観的 -> bacaan きゃっかんてき di r dan exRuby; (2) di kanjiChars/kanjiCharsExtra ganti compound yang keliru: 壁 hapus 完璧 (ganti 壁紙/壁際), 穫 hapus 漁獲 dan 豊穫 (ganti 収穫期), 稀 ganti 希少/希釈 menjadi 稀少/稀薄, 径 ganti 経路 menjadi 口径/径路, 忍 ganti 我慢 menjadi 忍者/忍び足; (3) hapus entri 勃つ dari kanjiVocab dan kotoba, pertahankan 勃発/勃興; (4) tambahkan test yang gagal bila compound tidak memuat kanji induk. Lalu jalankan audit silang bacaan dengan kamus morfologi dan laporkan semua selisih.
```

### T5 + M4: Keamanan data dan sync

```
Keamanan data: (a) di loadAppState/useAppState, jika JSON korup, simpan blob mentah ke key n2jago.v2.corrupt.<timestamp>, tampilkan banner dengan tombol 'Unduh data korup' dan 'Pulihkan', dan JANGAN menimpa sebelum pengguna memilih; (b) buat commit() murni (efek samping di luar updater); (c) di cloudSync.buildMutableProgressPayload, hitung ukuran JSON, beri peringatan jika >800 KB atau jika srs/customDecks dipotong, jangan potong diam-diam; (d) panggil ensureUserProfileDoc hanya saat profil berubah, bukan tiap push; (e) di firestore.rules validasi seluruh elemen list (bukan hanya elemen pertama) dan batasi panjang string; (f) jadikan 12 skenario di security_spec.md test emulator sungguhan. Jalankan npm test dan npm run test:emulator.
```

### M1: Perluasan konten

```
Perluas konten tanpa mengubah skema: >=600 kotoba N2 baru (kotobaExtra.ts), >=40 bunpou N3, >=100 kanji tunggal N3, >=150 kotoba N3; dokkai jadi >=60 bacaan, tiap bacaan >=2 soal, tambah tipe 統合理解 dan 情報検索; listening tambah tipe 総合理解 (>=9 soal) dan mock listening mendekati format asli. Semua dengan furigana lengkap, opsi sepadan panjangnya (lihat T1), dan lulus dataIntegrity.test.ts.
```

### M2 + M3: Offline dan audio

```
Offline dan audio: precache seluruh public/audio/listening/*.mp3 (total 5,7 MB) atau tambahkan tombol 'Unduh semua audio untuk offline' dengan indikator progres dan penyimpanan; ganti generator audio dari endpoint translate_tts tidak resmi ke penyedia TTS resmi (kunci via env, tidak di-commit). Untuk pengingat belajar, jujurkan teks UI bahwa pengingat hanya aktif saat aplikasi terbuka, atau implementasikan Web Push + service worker.
```

### M5 sampai M8: Kebersihan dan kualitas

```
Kebersihan: pasang ESLint (typescript-eslint, react-hooks, jsx-a11y) untuk src; tambahkan lang="ja" pada elemen teks Jepang (RubyText dan teks soal); ganti getDefaultExamDate agar memakai jadwal JLPT yang dapat dikonfigurasi (bukan tanggal tetap); sanitizer allowlist (<ruby>,<rt>,<rp>) di RubyText beserta test; hapus 10 import React tak terpakai; pindahkan vite/eslint/typescript/tailwind ke devDependencies; ubah name menjadi n2-jago; bersihkan README, .env.example, metadata.json dari Gemini; hapus .aistudio/ dan dev-dist/ dari repo; pin bun dan Node di CI sesuai engines Firebase; tambahkan override untuk @grpc/grpc-js; tambahkan test komponen (Vitest + Testing Library) untuk alur SRS dan mock exam.
```

---

Urutan paling berdampak: T1, T3, T4, lalu T2.
