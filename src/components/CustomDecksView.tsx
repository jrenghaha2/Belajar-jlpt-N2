import React, {useRef, useState} from 'react';
import {Download, FileSpreadsheet, Play, Plus, Trash2, Upload} from 'lucide-react';
import type {CustomCard, CustomDeck} from '../types';
import {exportDeckToAnkiTxt, exportDeckToCsv, parseCsvToCards} from '../utils/customDecks';
import {Jp} from './Jp';

export function CustomDecksView({
  decks,
  onUpsertDeck,
  onDeleteDeck,
  onStudyDeck,
  notify,
}: {
  decks: CustomDeck[];
  onUpsertDeck: (deck: CustomDeck) => void;
  onDeleteDeck: (deckId: string) => void;
  onStudyDeck: (deckId: string) => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(decks[0]?.id || '');
  const [newDeckName, setNewDeckName] = useState('');
  const [newDeckDesc, setNewDeckDesc] = useState('');

  // Manual card inputs
  const [front, setFront] = useState('');
  const [reading, setReading] = useState('');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');

  // CSV paste input
  const [csvText, setCsvText] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeDeck = decks.find((d) => d.id === selectedId) || decks[0] || null;

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckName.trim()) return;
    const deck: CustomDeck = {
      id: `deck_${Date.now()}`,
      name: newDeckName.trim(),
      description: newDeckDesc.trim() || 'Deck belajar pribadi',
      cards: [],
      createdAt: new Date().toISOString(),
    };
    onUpsertDeck(deck);
    setSelectedId(deck.id);
    setNewDeckName('');
    setNewDeckDesc('');
    notify(`Deck "${deck.name}" berhasil dibuat.`, 'success');
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck || !front.trim() || !meaning.trim()) return;
    const card: CustomCard = {
      id: `cc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      front: front.trim(),
      reading: reading.trim(),
      meaning: meaning.trim(),
      example: example.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpsertDeck({...activeDeck, cards: [...activeDeck.cards, card]});
    setFront('');
    setReading('');
    setMeaning('');
    setExample('');
    notify('Kartu berhasil ditambahkan ke deck.', 'success');
  };

  const handleImportCsv = (raw: string) => {
    if (!activeDeck) {
      notify('Buat atau pilih deck terlebih dahulu sebelum mengimpor CSV.', 'error');
      return;
    }
    const {cards, skippedRows} = parseCsvToCards(raw);
    if (cards.length === 0) {
      notify('Tidak ada baris valid. Format: depan,baca,arti,contoh (opsional)', 'error');
      return;
    }
    onUpsertDeck({...activeDeck, cards: [...activeDeck.cards, ...cards]});
    setCsvText('');
    notify(
      `${cards.length} kartu berhasil diimpor${skippedRows > 0 ? ` (${skippedRows} baris dilewati)` : ''}.`,
      'success'
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    handleImportCsv(text);
    e.target.value = '';
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Left: Deck List + Create Form */}
      <div className="space-y-4 lg:col-span-4">
        <form
          onSubmit={handleCreateDeck}
          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Buat Deck Sendiri</h2>
          <div className="mt-3 space-y-2.5">
            <input
              type="text"
              required
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              placeholder="Nama deck (mis. Kanji Kerja IT)"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              type="text"
              value={newDeckDesc}
              onChange={(e) => setNewDeckDesc(e.target.value)}
              placeholder="Deskripsi singkat (opsional)"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Buat Deck Baru</span>
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Daftar Deck ({decks.length})
          </h3>
          {decks.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Belum ada deck pribadi. Buat satu untuk mulai menambah kartu manual atau impor CSV.
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {decks.map((d) => {
                const active = activeDeck?.id === d.id;
                return (
                  <div
                    key={d.id}
                    className={`flex items-center justify-between rounded-lg border p-2.5 ${
                      active
                        ? 'border-sky-500 bg-sky-50/70 dark:border-sky-400 dark:bg-sky-500/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(d.id)}
                      className="flex-1 text-left"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{d.name}</div>
                      <div className="text-[11px] text-slate-500 tabular dark:text-slate-400">
                        {d.cards.length} kartu · {d.description}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDeck(d.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                      aria-label={`Hapus deck ${d.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Active Deck Editor, CSV Import, Anki Export */}
      <div className="space-y-4 lg:col-span-8">
        {!activeDeck ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" />
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
              Pilih atau Buat Deck Sendiri
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Kamu bisa menambahkan kartu satu per satu, mengimpor file CSV/TSV, melatihnya dengan SRS SM-2, dan mengekspor langsung ke Anki.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {activeDeck.name}
                  </h2>
                  <p className="text-xs text-slate-500 tabular dark:text-slate-400">
                    {activeDeck.cards.length} kartu · {activeDeck.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={activeDeck.cards.length === 0}
                    onClick={() => onStudyDeck(activeDeck.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-40"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Pelajari di SRS</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeDeck.cards.length === 0}
                    onClick={() => {
                      downloadFile(
                        exportDeckToAnkiTxt(activeDeck),
                        `${activeDeck.name.replace(/\s+/g, '_')}_anki.txt`,
                        'text/plain;charset=utf-8'
                      );
                      notify('File siap impor Anki (.txt) berhasil diunduh.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Ekspor Anki (.txt)</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeDeck.cards.length === 0}
                    onClick={() => {
                      downloadFile(
                        exportDeckToCsv(activeDeck),
                        `${activeDeck.name.replace(/\s+/g, '_')}.csv`,
                        'text/csv;charset=utf-8'
                      );
                      notify('File CSV berhasil diunduh.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Add Manual Card + Import CSV */}
            <div className="grid gap-4 md:grid-cols-2">
              <form
                onSubmit={handleAddCard}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Tambah Kartu Manual
                </h3>
                <div className="mt-3 space-y-2">
                  <input lang="ja"
                    type="text"
                    required
                    value={front}
                    onChange={(e) => setFront(e.target.value)}
                    placeholder="Depan / Kanji (mis. 把握)"
                    className="jp w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <input lang="ja"
                    type="text"
                    value={reading}
                    onChange={(e) => setReading(e.target.value)}
                    placeholder="Cara baca / Furigana (mis. はあく)"
                    className="jp w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <input
                    type="text"
                    required
                    value={meaning}
                    onChange={(e) => setMeaning(e.target.value)}
                    placeholder="Arti (mis. memahami sepenuhnya)"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <input lang="ja"
                    type="text"
                    value={example}
                    onChange={(e) => setExample(e.target.value)}
                    placeholder="Contoh kalimat (opsional)"
                    className="jp w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500"
                  >
                    + Tambah Kartu
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    Impor Massal CSV / TSV
                  </h3>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Pilih File .csv</span>
                  </button>
                  <input ref={fileRef} type="file" accept=".csv,.tsv,.txt" onChange={handleFileUpload} className="hidden" />
                </div>
                <textarea lang="ja"
                  rows={4}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={'front,reading,meaning,example\n把握,はあく,memahami penuh,現状を把握する。\n妥協,だきょう,kompromi,互いに妥協した。'}
                  className="jp mt-2.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  disabled={!csvText.trim()}
                  onClick={() => handleImportCsv(csvText)}
                  className="mt-2 w-full rounded-lg border border-sky-600 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-40 dark:border-sky-500 dark:text-sky-300 dark:hover:bg-sky-500/10"
                >
                  Impor Teks CSV ke Deck
                </button>
              </div>
            </div>

            {/* Cards List */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Isi Kartu ({activeDeck.cards.length})
              </h3>
              {activeDeck.cards.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Deck ini masih kosong. Tambahkan kartu di atas atau impor dari CSV.
                </p>
              ) : (
                <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                  {activeDeck.cards.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <Jp className="text-sm font-bold text-slate-900 dark:text-white">
                          {c.front}
                        </Jp>
                        {c.reading && (
                          <Jp className="ml-2 text-xs text-sky-700 dark:text-sky-400">
                            {c.reading}
                          </Jp>
                        )}
                        <span className="ml-2 text-xs text-slate-600 dark:text-slate-300">
                          — {c.meaning}
                        </span>
                        {c.example && (
                          <Jp as="div" className="text-[11px] text-slate-500 dark:text-slate-400">
                            {c.example}
                          </Jp>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpsertDeck({
                            ...activeDeck,
                            cards: activeDeck.cards.filter((x) => x.id !== c.id),
                          })
                        }
                        className="rounded p-1 text-slate-400 hover:text-rose-600"
                        aria-label={`Hapus kartu ${c.front}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
