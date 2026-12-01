import type {DokkaiCategory} from '../types';

/**
 * Recommended JLPT N2 target reading durations (in seconds) per passage format.
 */
export function getDokkaiTargetSeconds(category: DokkaiCategory): number {
  switch (category) {
    case 'Pendek':
      return 2 * 60; // 2 min
    case 'Menengah':
      return 4 * 60; // 4 min
    case 'Panjang':
      return 7 * 60; // 7 min
    case 'Perbandingan':
      return 5 * 60; // 5 min
    case 'Informasi':
      return 4 * 60; // 4 min
    default:
      return 4 * 60;
  }
}

/**
 * Splits a Japanese HTML paragraph (containing <ruby>/<rt> tags) into individual
 * sentences at Japanese full stops (。), without ever splitting inside HTML tags.
 */
export function splitRubySentences(html: string): string[] {
  if (!html) return [];
  const sentences: string[] = [];
  let buf = '';
  let insideTag = false;

  for (let i = 0; i < html.length; i += 1) {
    const ch = html[i];
    buf += ch;
    if (ch === '<') {
      insideTag = true;
    } else if (ch === '>') {
      insideTag = false;
    } else if (!insideTag && (ch === '。' || ch === '？' || ch === '！')) {
      // Keep closing quotation marks attached to the sentence (e.g. 。」)
      const next = html[i + 1];
      if (next === '」' || next === '』' || next === '）' || next === ')') {
        buf += next;
        i += 1;
      }
      sentences.push(buf);
      buf = '';
    }
  }

  if (buf.trim()) {
    sentences.push(buf);
  }
  return sentences.length > 0 ? sentences : [html];
}
