# Laporan Audit Konten & Furigana (`reports/`)

Direktori ini menyimpan seluruh jejak audit otomatis dan keputusan bacaan untuk konten JLPT N2/N3 di N2 Jago. File duplikat (`furigana-decisions-phase2.csv`, identik dengan `furigana-questions-decisions.csv`) telah dihapus agar setiap laporan memiliki satu sumber kebenaran.

## Audit Konten Soal & Kunci
- `content-audit.csv` — Daftar lengkap 111 temuan audit akurasi soal/opsi/penjelasan beserta tingkat (`tinggi`, `sedang`, `rendah`) dan status (`diterapkan` vs `ditunda`).
- `content-audit-applied.csv` — Log 29 perubahan unik (mencakup seluruh 30 temuan `tinggi`) dengan nilai sebelum/sesudah dan alasan perubahan.
- `content-audit-coverage.csv` — Ringkasan cakupan audit 100% pada 5 dataset soal (`DIAGNOSTIC_BANK`, `PRACTICE_QUESTIONS`, `DOKKAI_PASSAGES`, `LISTENING_QUESTIONS`, dan `KONTRAS_GROUPS`; total 715 butir). Dataset `N2_EXAM_DRILLS` (96 butir format resmi N2) belum termasuk dalam audit konten ini.

## Audit & Verifikasi Furigana
- `furigana-scope.csv` — Pemetaan cakupan setiap field data (apakah tampil di UI dan apakah diberi `<ruby>`).
- `furigana-remaining-check.csv` — Pemeriksaan dual-analyzer pada field tersisa Fase 2 (`N2_CLOZE_PASSAGES`, `N2_USAGE_LIST`, `N2_PARAPHRASE_LIST`, `LISTENING_QUESTIONS.situation`, `KONTRAS_GROUPS.items`, `CONFUSABLE_KANJI`, `DOKKAI_PASSAGES.titleRuby/infoTable`, `COMPOUND_VERBS`, `collocationsRuby`), termasuk 16 item keyakinan `rendah` untuk tinjauan manual.
- `furigana-final-check.csv` — Verifikasi token dua-analyzer untuk seluruh field ber-ruby (contoh kalimat, bacaan, soal, opsi, penjelasan).
- `furigana-rendaku-audit.csv` — Audit khusus kata majemuk rawan rendaku/counter (`揃え`, `不足`, `袋`, `箱`, `口`, `中`, `場`, `分`, dst.).
- `furigana-questions-decisions.csv` — Keputusan bacaan kontekstual untuk soal, opsi, dan penjelasan beserta tingkat keyakinan.
- `furigana-questions-verification.csv` — Perbandingan bacaan ruby soal/opsi terhadap analyzer kedua (UniDic).
- `furigana-decisions.csv` — Keputusan bacaan kontekstual untuk contoh kalimat kosakata, bunpou, dokkai, dan listening.
- `furigana-verification.csv` — Verifikasi selisih bacaan contoh kalimat antara ruby final dan analyzer kedua.
- `furigana-review.csv` — Daftar kandidat bacaan polisemik awal dari proses anotasi contoh kalimat.
- `ruby-structural-fixes.csv` — Catatan perbaikan struktur tag `<ruby>` (pemisahan okurigana di luar `<ruby>`, penggabungan jukujikun).
