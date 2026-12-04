import { describe, expect, it, vi } from 'vitest';

// Fake model: relevance = number of query words present in the passage.
vi.mock('@xenova/transformers', () => ({
  AutoTokenizer: {
    from_pretrained: async () => (queries, { text_pair: pairs }) => ({ queries, pairs }),
  },
  AutoModelForSequenceClassification: {
    from_pretrained: async () => async ({ queries, pairs }) => ({
      logits: {
        dims: [pairs.length, 1],
        data: pairs.map((p, i) => queries[i].split(' ').filter((w) => p.includes(w)).length),
      },
    }),
  },
}));

const { crossEncoderScores, rerankWithCrossEncoder } = await import('../src/rag/crossEncoder.js');

describe('cross-encoder reranker', () => {
  it('scores every pair, across batches', async () => {
    const passages = Array.from({ length: 11 }, (_, i) => (i === 7 ? 'rtx 4070 loja b' : `doc ${i}`));
    const scores = await crossEncoderScores('rtx 4070 loja b', passages, { model: 'fake', batchSize: 4 });
    expect(scores).toHaveLength(11);
    expect(Math.max(...scores)).toBe(scores[7]);
  });

  it('reorders fused candidates and keeps provenance', async () => {
    const hits = [
      { chunk_id: 'a', score: 0.9, text: 'mouse logitech' },
      { chunk_id: 'b', score: 0.5, text: 'rtx 4070 loja b preço' },
      { chunk_id: 'c', score: 0.7, text: 'rtx 4070 loja a' },
    ];
    const out = await rerankWithCrossEncoder('rtx 4070 loja b', hits, { limit: 2, model: 'fake' });
    expect(out.map((h) => h.chunk_id)).toEqual(['b', 'c']);
    expect(out[0].rank).toBe(1);
    expect(out[0].sources).toMatchObject({ fused: 0.5, cross: 4 });
  });
});
