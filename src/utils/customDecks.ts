import type {CustomCard, CustomDeck} from '../types';

/**
 * Parses CSV or TSV text into CustomCard entries.
 * Supports:
 * - Comma (`,`), semicolon (`;`), or Tab (`\t`) delimiters (auto-detected)
 * - Quoted fields with escaped quotes (`""`)
 * - Optional header row (`front,reading,meaning,example,tags` or `kanji,furigana,arti,...`)
 */
export function parseCsvToCards(rawText: string, nowIso: string = new Date().toISOString()): {
  cards: CustomCard[];
  skippedRows: number;
} {
  const cleaned = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleaned) return {cards: [], skippedRows: 0};

  const firstLine = cleaned.split('\n')[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = tabCount >= commaCount && tabCount > 0 ? '\t' : semiCount > commaCount ? ';' : ',';

  const rows = parseDelimitedRows(cleaned, delimiter);
  const cards: CustomCard[] = [];
  let skippedRows = 0;

  rows.forEach((cols, rowIdx) => {
    const trimmed = cols.map((c) => c.trim());
    if (trimmed.every((c) => !c)) return;

    // Detect header row on first row
    if (rowIdx === 0) {
      const h0 = trimmed[0].toLowerCase();
      const h1 = (trimmed[1] || '').toLowerCase();
      if (
        ['front', 'kanji', 'kata', 'word', 'term', 'depan', 'jp', 'japanese'].includes(h0) &&
        ['reading', 'furigana', 'kana', 'baca', 'meaning', 'arti', 'back'].includes(h1)
      ) {
        return;
      }
    }

    const front = trimmed[0] || '';
    let reading = '';
    let meaning = '';
    let example = '';
    let tags: string[] = [];

    if (trimmed.length === 2) {
      // 2-column CSV: front, meaning
      meaning = trimmed[1] || '';
    } else {
      // 3+ column CSV: front, reading, meaning, [example], [tags]
      reading = trimmed[1] || '';
      meaning = trimmed[2] || '';
      example = trimmed[3] || '';
      if (trimmed[4]) {
        tags = trimmed[4]
          .split(/[|\s]+/)
          .map((t) => t.trim())
          .filter(Boolean);
      }
    }

    if (!front || !meaning) {
      skippedRows += 1;
      return;
    }

    cards.push({
      id: `cc_${Date.now()}_${rowIdx}_${Math.random().toString(36).slice(2, 6)}`,
      front,
      reading,
      meaning,
      example: example || undefined,
      tags: tags.length > 0 ? tags : undefined,
      createdAt: nowIso,
    });
  });

  return {cards, skippedRows};
}

function parseDelimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"' && field === '') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

/**
 * Exports a CustomDeck (or any card list) to Anki-importable TSV text format.
 * Includes Anki header directives (`#separator:tab`, `#html:true`, `#tags column:3`)
 * so Anki desktop/mobile imports Front, Back (reading + meaning + example), and Tags cleanly.
 */
export function exportDeckToAnkiTxt(deck: CustomDeck): string {
  const sanitize = (s: string) => s.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
  const header = [
    '#separator:tab',
    '#html:true',
    '#notetype:Basic',
    `#deck:${deck.name.replace(/[\r\n\t]/g, ' ')}`,
    '#columns:Front\tBack\tTags',
  ];

  const lines = deck.cards.map((card) => {
    const front = sanitize(card.front);
    const backParts: string[] = [];
    if (card.reading) backParts.push(`<div><b>${sanitize(card.reading)}</b></div>`);
    backParts.push(`<div>${sanitize(card.meaning)}</div>`);
    if (card.example) backParts.push(`<div style="margin-top:6px;color:#555">${sanitize(card.example)}</div>`);
    const tags = ['n2jago', ...(card.tags || [])]
      .map((t) => t.replace(/\s+/g, '_'))
      .join(' ');
    return `${front}\t${backParts.join('')}\t${tags}`;
  });

  return [...header, ...lines].join('\n');
}

export function exportDeckToCsv(deck: CustomDeck): string {
  const esc = (v: string) => {
    if (/[",\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
    return v;
  };
  const header = 'front,reading,meaning,example,tags';
  const rows = deck.cards.map((c) =>
    [
      esc(c.front),
      esc(c.reading || ''),
      esc(c.meaning),
      esc(c.example || ''),
      esc((c.tags || []).join(' ')),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
