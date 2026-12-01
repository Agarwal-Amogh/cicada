// Light formatting for entries (the Aa panel, Decision 0013). The text box is
// plain, so formatting is kept as small marks in the text itself:
// **bold**, *italic*, __underline__, ~~strike~~, and at the start of a line
// "• " (list), "1. " (numbered) or "> " (quote). The reader draws them; home
// cards and read-aloud use the plain words.

export type Style = { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean };
export type Span = Style & { text: string };
export type LineKind = 'text' | 'bullet' | 'number' | 'quote';
export type Line = { kind: LineKind; marker: string; spans: Span[] };

const MARKS: [string, keyof Style][] = [
  ['**', 'bold'],
  ['__', 'underline'],
  ['~~', 'strike'],
  ['*', 'italic'],
];

/** Splits one line's inline marks into styled spans. Unclosed marks stay as plain text. */
export function parseSpans(text: string, style: Style = {}): Span[] {
  for (let i = 0; i < text.length; i++) {
    for (const [mark, key] of MARKS) {
      if (!text.startsWith(mark, i)) continue;
      const end = text.indexOf(mark, i + mark.length);
      if (end <= i + mark.length) continue;
      const before = text.slice(0, i);
      const inner = text.slice(i + mark.length, end);
      const after = text.slice(end + mark.length);
      return [
        ...(before ? [{ ...style, text: before }] : []),
        ...parseSpans(inner, { ...style, [key]: true }),
        ...parseSpans(after, style),
      ];
    }
  }
  return text ? [{ ...style, text }] : [];
}

/** The entry as lines, each with its kind and styled spans. */
export function parseRich(body: string): Line[] {
  return body.split('\n').map((raw) => {
    let kind: LineKind = 'text';
    let marker = '';
    let rest = raw;
    const num = /^(\d+)\.\s/.exec(raw);
    if (raw.startsWith('• ')) {
      kind = 'bullet';
      marker = '•';
      rest = raw.slice(2);
    } else if (num) {
      kind = 'number';
      marker = `${num[1]}.`;
      rest = raw.slice(num[0].length);
    } else if (raw.startsWith('> ')) {
      kind = 'quote';
      rest = raw.slice(2);
    }
    return { kind, marker, spans: parseSpans(rest) };
  });
}

/** The words without any marks: for home cards, read-aloud and search. */
export function plainText(body: string): string {
  return parseRich(body)
    .map((l) => l.spans.map((s) => s.text).join(''))
    .join('\n');
}

/** Wraps the selected text in a mark, or inserts an empty pair at the cursor. Returns the new text and cursor. */
export function wrapSelection(text: string, start: number, end: number, mark: string): { text: string; cursor: number } {
  const inner = text.slice(start, end);
  const next = text.slice(0, start) + mark + inner + mark + text.slice(end);
  return { text: next, cursor: end + mark.length * (inner ? 2 : 1) };
}

/** Starts the line the cursor is on with a list or quote marker (or removes it if already there). */
export function toggleLinePrefix(text: string, cursor: number, prefix: '• ' | '1. ' | '> '): { text: string; cursor: number } {
  const lineStart = text.lastIndexOf('\n', cursor - 1) + 1;
  const line = text.slice(lineStart);
  if (line.startsWith(prefix)) {
    return { text: text.slice(0, lineStart) + line.slice(prefix.length), cursor: Math.max(lineStart, cursor - prefix.length) };
  }
  return { text: text.slice(0, lineStart) + prefix + line, cursor: cursor + prefix.length };
}
