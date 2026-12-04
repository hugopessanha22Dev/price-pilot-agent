import { describe, it, expect } from 'vitest';
import { parseAskRequest, MAX_LIMIT, MAX_QUESTION_CHARS } from '../src/api/requestGuards.js';

describe('parseAskRequest', () => {
  it('requires question', () => {
    expect(parseAskRequest({}).error).toBe('question_required');
  });

  it('rejects oversized question', () => {
    const result = parseAskRequest({ question: 'q'.repeat(MAX_QUESTION_CHARS + 1) });
    expect(result.ok).toBe(false);
    expect(result.error).toBe('question_too_long');
  });

  it('clamps limit and sanitizes filters', () => {
    const result = parseAskRequest({
      question: 'menor preço RTX 4070',
      limit: 999,
      filters: { category: 'gpu', evil: '1' },
    });
    expect(result.ok).toBe(true);
    expect(result.value.limit).toBe(MAX_LIMIT);
    expect(result.value.filters).toEqual({ category: 'gpu' });
  });
});
