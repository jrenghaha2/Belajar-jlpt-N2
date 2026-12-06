const ALLOWED_RUBY_TAG_RE = /^<\/?(?:ruby|rt|rp)>$/i;

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Strictly sanitizes furigana HTML so ONLY bare `<ruby>`, `</ruby>`, `<rt>`, `</rt>`,
 * `<rp>`, and `</rp>` tags are rendered as markup. Any attributes or non-allowlisted
 * HTML tags are escaped into plain text.
 */
export function sanitizeRubyHtml(input: string): string {
  if (!input) return '';
  if (!input.includes('<') && !input.includes('>') && !input.includes('&')) return input;

  let result = '';
  let lastIndex = 0;
  const tagRegex = /<\/?[^>]+>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtml(input.slice(lastIndex, match.index));
    }
    const rawTag = match[0];
    if (ALLOWED_RUBY_TAG_RE.test(rawTag)) {
      result += rawTag.toLowerCase();
    } else {
      result += escapeHtml(rawTag);
    }
    lastIndex = tagRegex.lastIndex;
  }
  if (lastIndex < input.length) {
    result += escapeHtml(input.slice(lastIndex));
  }
  return result;
}

/**
 * Strips `<ruby>`, `<rt>...</rt>`, `<rp>...</rp>`, and any stray HTML tags
 * from curated furigana-annotated strings to obtain clean plain Japanese text.
 */
export function stripRubyHtml(input: string): string {
  if (!input || !input.includes('<')) return input;
  return input
    .replace(/<rp>.*?<\/rp>/gi, '')
    .replace(/<rt>.*?<\/rt>/gi, '')
    .replace(/<[^>]+>/g, '');
}
