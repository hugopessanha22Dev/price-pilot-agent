import { describe, it, expect } from 'vitest';
import { cosineSimilarity, rerankByCosine } from '../src/rag/rerank.js';
import { selectContextHits } from '../src/rag/context.js';
import { sanitizeFilters } from '../src/rag/filters.js';

describe('cosineSimilarity / rerankByCosine', () => {
  it('returns 1 for identical unit vectors', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
  });

  it('promotes the more similar hit', () => {
    const hits = [
      { chunk_id: 'weak', score: 0.9, text: 'a' },
      { chunk_id: 'strong', score: 0.1, text: 'b' },
    ];
    const query = [1, 0];
    const vectors = [
      [0.1, 0.9],
      [0.99, 0.1],
    ];
    const ranked = rerankByCosine(hits, query, vectors, { limit: 2 });
    expect(ranked[0].chunk_id).toBe('strong');
    expect(ranked[0].rank).toBe(1);
  });
});

describe('selectContextHits', () => {
  it('stops when budget is exhausted', () => {
    const hits = [
      { chunk_id: 'a', text: 'x'.repeat(100), meta: {} },
      { chunk_id: 'b', text: 'y'.repeat(100), meta: {} },
      { chunk_id: 'c', text: 'z'.repeat(100), meta: {} },
    ];
    const { hits: selected } = selectContextHits(hits, { maxChars: 250 });
    expect(selected.length).toBeGreaterThanOrEqual(1);
    expect(selected.length).toBeLessThan(3);
    expect(selected[0].chunk_id).toBe('a');
  });
});

describe('sanitizeFilters', () => {
  it('drops unknown and dangerous keys', () => {
    const out = sanitizeFilters({
      category: 'gpu',
      drop_table: 'chunks',
      'meta->>': 'x',
      store: 'loja_a',
    });
    expect(out).toEqual({ category: 'gpu', store: 'loja_a' });
  });

  it('rejects control characters', () => {
    expect(sanitizeFilters({ category: 'gpu\u0000' })).toEqual({});
  });
});
