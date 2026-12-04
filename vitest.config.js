import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Unit tests never download real models; retrieval quality with real
    // rerankers is measured by `npm run eval:ablation` instead.
    env: { RERANK_MODE: 'none' },
  },
});
