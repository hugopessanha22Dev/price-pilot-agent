import { describe, it, expect } from 'vitest';
import { chunkMarkdown } from '../src/rag/chunk.js';

describe('chunkMarkdown semantic units', () => {
  it('splits distinct headings into separate chunks', () => {
    const chunks = chunkMarkdown('# A\n\npara1\n\n# B\n\npara2');
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.some((c) => c.startsWith('# A'))).toBe(true);
    expect(chunks.some((c) => c.startsWith('# B'))).toBe(true);
  });

  it('keeps a small markdown table in one chunk', () => {
    const table = [
      '# Ofertas',
      '',
      '| Loja | Preço |',
      '|------|------:|',
      '| A | 10 |',
      '| B | 9 |',
    ].join('\n');
    const chunks = chunkMarkdown(table, { maxChars: 900 });
    const withTable = chunks.find((c) => c.includes('| A | 10 |'));
    expect(withTable).toBeTruthy();
    expect(withTable).toContain('| B | 9 |');
  });

  it('returns empty for blank input', () => {
    expect(chunkMarkdown('   ')).toEqual([]);
  });
});
