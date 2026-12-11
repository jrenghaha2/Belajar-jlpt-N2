import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../../App';
import {LISTENING_QUESTIONS} from '../../data/listening';
import {createDefaultState} from '../../utils/storage';
import {clearMockExamDraft, loadMockExamDraft} from '../../utils/examDraft';
import {HomeView} from '../HomeView';
import {ListeningView} from '../ListeningView';
import {MockExamView} from '../MockExamView';
import {SrsFlashcardView} from '../SrsFlashcardView';
import {UpdateBanner} from '../UpdateBanner';

beforeEach(() => {
  localStorage.clear();
  clearMockExamDraft();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('N2 Jago UI critical flows (Fase 6)', () => {
  it('1. SRS flashcard flow: flips card, enables rating buttons, and records rating', () => {
    const state = createDefaultState();
    const onRate = vi.fn();
    const onMarkStatus = vi.fn();
    const onBulkClearStatus = vi.fn();
    const onSessionActiveChange = vi.fn();

    render(
      <SrsFlashcardView
        state={state}
        onRate={onRate}
        onMarkStatus={onMarkStatus}
        onBulkClearStatus={onBulkClearStatus}
        onSessionActiveChange={onSessionActiveChange}
      />
    );

    const goodButton = screen.getByRole('button', {name: /Bagus/i});
    expect(goodButton).toBeDisabled();

    const flipBtn = screen.getByRole('button', {name: /Balik kartu flashcard/i});
    fireEvent.click(flipBtn);

    expect(goodButton).not.toBeDisabled();
    expect(onSessionActiveChange).toHaveBeenCalledWith(true);

    fireEvent.click(goodButton);
    expect(onRate).toHaveBeenCalledTimes(1);
    expect(onRate.mock.calls[0]?.[1]).toBe('kanji');
    expect(onRate.mock.calls[0]?.[2]).toBe('good');
  });

  it('2. Mock exam flow: starts exam, saves draft, resumes draft, and completes scoring', async () => {
    const state = createDefaultState();
    const onFinishMock = vi.fn();
    const onSessionActiveChange = vi.fn();

    const {unmount} = render(
      <MockExamView
        state={state}
        onFinishMock={onFinishMock}
        onSessionActiveChange={onSessionActiveChange}
      />
    );

    // Start written exam (120 Poin: sec1 -> sec2 -> result)
    const startBtn = screen.getByRole('button', {name: /Mulai Latihan Panjang \(120 Poin\)/i});
    fireEvent.click(startBtn);

    expect(onSessionActiveChange).toHaveBeenCalledWith(true);
    // Answer the first option button in Section 1
    const firstOptionBtn = screen.getAllByRole('button').find((b) => /^A\./.test(b.textContent?.trim() || ''));
    expect(firstOptionBtn).toBeDefined();
    fireEvent.click(firstOptionBtn!);

    await waitFor(() => {
      const draft = loadMockExamDraft();
      expect(draft).not.toBeNull();
      expect(draft?.stage).toBe('sec1');
      expect(Object.keys(draft?.sec1Ans || {}).length).toBe(1);
    });

    // Simulate page reload / PWA interruption and verify "Lanjutkan ujian" recovery banner
    unmount();

    render(
      <MockExamView
        state={state}
        onFinishMock={onFinishMock}
        onSessionActiveChange={onSessionActiveChange}
      />
    );

    expect(screen.getByRole('region', {name: /Lanjutkan ujian Mock Exam/i})).toBeInTheDocument();
    const resumeBtn = screen.getByRole('button', {name: /Lanjutkan Ujian/i});
    fireEvent.click(resumeBtn);

    // Advance Section 1 -> Section 2 -> Finish
    const nextSecBtn = screen.getByRole('button', {name: /Lanjut ke 読解/i});
    fireEvent.click(nextSecBtn);

    const finishBtn = screen.getByRole('button', {name: /Selesai & Hitung Skor \(120\)/i});
    fireEvent.click(finishBtn);

    expect(onFinishMock).toHaveBeenCalledTimes(1);
    expect(onFinishMock.mock.calls[0]?.[0]?.mode).toBe('written');
    expect(loadMockExamDraft()).toBeNull();
  });

  it('3. Corrupt local data recovery banner renders quarantine notice and allows safe reset', () => {
    localStorage.setItem('n2jago.v2', '{corrupt-json-payload');

    render(<App />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/Data lokal tidak terbaca/i);
    expect(alert).toHaveTextContent(/n2jago\.v2\.corrupt\./i);
    expect(screen.getByRole('button', {name: /Unduh Data Korup/i})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: /Mulai Baru/i})).toBeInTheDocument();
  });

  it('4. Audio download button in ListeningView caches audio files via Cache Storage', async () => {
    const state = createDefaultState();
    const onCompleteItem = vi.fn();

    const stored = new Map<string, Response>();
    const fakeCache = {
      match: vi.fn(async (url: string) => stored.get(url)),
      put: vi.fn(async (url: string, res: Response) => {
        stored.set(url, res);
      }),
    };
    const fakeCaches = {
      open: vi.fn(async () => fakeCache),
      keys: vi.fn(async () => ['n2jago-listening-audio-v1', 'n2jago-listening-audio-v2']),
      delete: vi.fn(async () => true),
    };
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: fakeCaches,
    });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), {status: 200}));

    render(<ListeningView state={state} onCompleteItem={onCompleteItem} />);

    const downloadBtn = await screen.findByRole('button', {
      name: /Unduh (Semua )?Audio Offline/i,
    });
    fireEvent.click(downloadBtn);

    const expectedAudioCount = LISTENING_QUESTIONS.filter((q) => Boolean(q.audioUrl)).length;
    await waitFor(() => {
      expect(
        screen.getByText(new RegExp(`Audio Offline Siap \\(${expectedAudioCount}/${expectedAudioCount}\\)`))
      ).toBeInTheDocument();
    });
    expect(fakeCaches.delete).toHaveBeenCalledWith('n2jago-listening-audio-v1');
    expect(fetchSpy).toHaveBeenCalledTimes(expectedAudioCount);
    expect(fakeCache.put).toHaveBeenCalledTimes(expectedAudioCount);
  });

  it('5. PWA UpdateBanner shows when available, hides during active sessions, and fires onUpdate', () => {
    const onUpdate = vi.fn();
    const onDismiss = vi.fn();

    const {rerender} = render(
      <UpdateBanner available={false} suppressed={false} onUpdate={onUpdate} onDismiss={onDismiss} />
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    // Suppressed during active exam / quiz / SRS session
    rerender(
      <UpdateBanner available={true} suppressed={true} onUpdate={onUpdate} onDismiss={onDismiss} />
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    // Visible once session is idle
    rerender(
      <UpdateBanner available={true} suppressed={false} onUpdate={onUpdate} onDismiss={onDismiss} />
    );
    expect(screen.getByRole('status')).toHaveTextContent(/Pembaruan tersedia/i);

    fireEvent.click(screen.getByRole('button', {name: /Perbarui Sekarang/i}));
    expect(onUpdate).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', {name: /Tunda pembaruan aplikasi/i}));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('6. MockExam supports Official JLPT N2 105+50m timing and refunds listening quota on playback failure', async () => {
    const state = createDefaultState();
    const onFinishMock = vi.fn();

    // Force Audio.play() failure & no SpeechSynthesis in jsdom
    const origAudio = globalThis.Audio;
    class FailingAudio {
      preload = '';
      playbackRate = 1;
      duration = 0;
      currentTime = 0;
      ontimeupdate: (() => void) | null = null;
      onloadedmetadata: (() => void) | null = null;
      onplaying: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play() {
        return Promise.reject(new Error('Autoplay blocked'));
      }
      pause() {}
    }
    vi.stubGlobal('Audio', FailingAudio);

    try {
      render(<MockExamView state={state} onFinishMock={onFinishMock} />);

      fireEvent.click(screen.getByRole('button', {name: /Waktu Resmi JLPT N2 · 105 \+ 50 Menit/i}));
      fireEvent.click(screen.getByRole('button', {name: /Lengkap \+ Audio · 3 Bagian \(180 Poin\)/i}));
      fireEvent.click(
        screen.getByRole('button', {name: /Mulai Waktu Resmi JLPT N2 \(105\+50 mnt\) \(180 Poin\)/i})
      );

      // Shared 105:00 timer for Language Knowledge + Reading
      expect(screen.getByText(/105:00|104:5\d/)).toBeInTheDocument();
      // Can switch to Reading (読解) and back to Language Knowledge (言語知識) under shared clock
      fireEvent.click(screen.getByRole('button', {name: /Lanjut ke 読解/i}));
      expect(screen.getByRole('button', {name: /1\. 言語知識/i})).toBeInTheDocument();

      // Advance to Listening (50:00)
      fireEvent.click(screen.getByRole('button', {name: /Lanjut ke 聴解/i}));
      expect(screen.getByText(/50:00|49:5\d/)).toBeInTheDocument();

      // Attempt to play first listening question — both MP3 & TTS fail, quota MUST remain available
      const playButtons = screen.getAllByRole('button', {name: /Putar Audio \(1x\)/i});
      fireEvent.click(playButtons[0]);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/Kuota 1x putar tidak dikurangi/i);
      });
      // First button must still be enabled for retry (not locked to "Sudah Diputar (1/1)")
      expect(screen.getAllByRole('button', {name: /Putar Audio \(1x\)/i})[0]).not.toBeDisabled();
    } finally {
      vi.stubGlobal('Audio', origAudio);
    }
  });

  it('7. HomeView shows "Belum cukup data" instead of fake 30% for a brand-new user', () => {
    const state = createDefaultState();
    render(<HomeView state={state} onNavigate={vi.fn()} onUpdateExamGoal={vi.fn()} />);

    expect(screen.getByText(/Indikator Progres \(Non-Resmi\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Belum cukup data/i)).toBeInTheDocument();
    expect(screen.queryByText(/Prediksi Kesiapan/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Siap Lulus Tinggi/i)).not.toBeInTheDocument();
  });
});
