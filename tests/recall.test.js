import { describe, it, expect } from 'vitest';
import { recallAtK, meanRecall, RECALL_GATE } from '../eval/metrics.js';

describe('recallAtK', () => {
  it('scores full hit in top-K', () => {
    expect(recallAtK(['a', 'b', 'c'], ['a', 'b'], 5)).toBe(1);
  });

  it('scores partial hit', () => {
    expect(recallAtK(['a', 'x', 'y'], ['a', 'b'], 5)).toBe(0.5);
  });

  it('ignores hits beyond K', () => {
    expect(recallAtK(['x', 'y', 'a'], ['a'], 2)).toBe(0);
  });

  it('returns 0 for empty relevant', () => {
    expect(recallAtK(['a'], [], 5)).toBe(0);
  });
});

describe('meanRecall', () => {
  it('averages per-query recall', () => {
    expect(meanRecall([{ recall: 1 }, { recall: 0.5 }])).toBe(0.75);
  });

  it('returns 0 for empty list', () => {
    expect(meanRecall([])).toBe(0);
  });
});

describe('gate', () => {
  it('documents Fase 1 gate', () => {
    expect(RECALL_GATE).toBe(0.7);
  });
});
