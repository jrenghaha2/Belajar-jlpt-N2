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
