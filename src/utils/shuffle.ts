export interface ShuffledOptions {
  options: string[];
  correctIndex: number;
  originalOrder: number[];
}

/**
 * Deterministic string hash (FNV-1a 32-bit) so a question renders with a stable
 * shuffled option order within a session/attempt while remaining balanced across items.
 */
export function hashString(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Mulberry32 PRNG */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shuffles an option array using Fisher-Yates and maps the original correctIndex
 * to its new position. Eliminates static answer-position bias (e.g. Dokkai B-bias)
 * without mutating source question data.
 */
export function shuffleOptions(
  opts: readonly string[],
  correctIndex: number,
  seedOrRng?: string | number | (() => number)
): ShuffledOptions {
  if (opts.length <= 1) {
    return {
      options: [...opts],
      correctIndex: opts.length === 1 ? 0 : -1,
      originalOrder: opts.map((_, i) => i),
    };
  }

  let rng: () => number;
  if (typeof seedOrRng === 'function') {
    rng = seedOrRng;
  } else if (typeof seedOrRng === 'number') {
    rng = createSeededRng(seedOrRng);
  } else if (typeof seedOrRng === 'string') {
    rng = createSeededRng(hashString(seedOrRng));
  } else {
    rng = Math.random;
  }

  const indices = opts.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const options = indices.map((origIdx) => opts[origIdx]);
  const newCorrectIndex = indices.indexOf(correctIndex);

  return {
    options,
    correctIndex: newCorrectIndex,
    originalOrder: indices,
  };
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
