import { describe, expect, it } from '@jest/globals';

import { parseRich, parseSpans, plainText, toggleLinePrefix, wrapSelection } from './richText';

describe('parseSpans', () => {
  it('styles marked words and leaves the rest plain', () => {
    expect(parseSpans('a **b** c')).toEqual([{ text: 'a ' }, { text: 'b', bold: true }, { text: ' c' }]);
  });

  it('nests marks', () => {
    expect(parseSpans('**bold *both* end**')).toEqual([
      { text: 'bold ', bold: true },
      { text: 'both', bold: true, italic: true },
      { text: ' end', bold: true },
    ]);
  });

  it('keeps an unclosed mark as text', () => {
    expect(parseSpans('2 * 3 = 6')).toEqual([{ text: '2 * 3 = 6' }]);
  });
});

describe('parseRich', () => {
  it('reads list, numbered and quote lines', () => {
    const lines = parseRich('• tea\n2. run\n> said it\nplain');
    expect(lines.map((l) => [l.kind, l.marker])).toEqual([
      ['bullet', '•'],
      ['number', '2.'],
      ['quote', ''],
      ['text', ''],
    ]);
    expect(lines[2].spans[0].text).toBe('said it');
  });
});

describe('plainText', () => {
  it('drops every mark', () => {
    expect(plainText('• **Slept** badly\n> ~~ok~~ __fine__')).toBe('Slept badly\nok fine');
  });
});

describe('editing helpers', () => {
  it('wraps a selection', () => {
    expect(wrapSelection('slept badly', 6, 11, '**')).toEqual({ text: 'slept **badly**', cursor: 15 });
  });

  it('inserts an empty pair at the cursor', () => {
    expect(wrapSelection('ab', 1, 1, '*')).toEqual({ text: 'a**b', cursor: 2 });
  });

  it('toggles a list marker on the current line', () => {
    const on = toggleLinePrefix('one\ntwo', 5, '• ');
    expect(on.text).toBe('one\n• two');
    expect(toggleLinePrefix(on.text, on.cursor, '• ').text).toBe('one\ntwo');
  });
});
