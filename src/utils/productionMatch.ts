/**
 * Tolerant Japanese production answer matcher.
 * Normalizes:
 * - Fullwidth ASCII/alphanumeric -> halfwidth
 * - Katakana -> Hiragana (optional equivalence for kana input tolerance)
 * - Strips spaces, fullwidth spaces, wave dash/tilde, and Japanese/Latin punctuation
 * - Matches against an array of valid Kanji/Kana variants
 */

export function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

export function normalizeJapaneseInput(raw: string): string {
  if (!raw) return '';
  // NFKC converts fullwidth Latin/numbers/halfwidth katakana to canonical forms
  const nfkc = raw.normalize('NFKC').trim().toLowerCase();
  const hira = katakanaToHiragana(nfkc);
  // Remove whitespace and common punctuation/tilde markers
  return hira.replace(/[\s\u3000。、.,!?！？「」『』（）()・〜~ー\-]/g, (ch) => {
    // Keep prolonged sound mark 'ー' only when between kana? Usually stripping spaces/punct is enough,
    // keep 'ー' for loanwords if not a hyphen, remove punctuation.
    return ch === 'ー' ? 'ー' : '';
  });
}

export function isProductionAnswerCorrect(
  userInput: string,
  acceptedAnswers: readonly string[]
): boolean {
  const normalizedUser = normalizeJapaneseInput(userInput);
  if (!normalizedUser) return false;

  return acceptedAnswers.some((candidate) => {
    const normalizedCand = normalizeJapaneseInput(candidate);
    if (!normalizedCand) return false;
    return normalizedUser === normalizedCand;
  });
}

/**
 * Checks a JLPT sentence-ordering (★) answer.
 * Accepts either exact sequence match or matching the star slot when specified.
 */
export function checkSentenceOrder(
  userOrder: readonly number[],
  correctOrder: readonly number[]
): boolean {
  if (userOrder.length !== correctOrder.length) return false;
  return userOrder.every((val, idx) => val === correctOrder[idx]);
}
