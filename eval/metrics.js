/**
 * Retrieval metrics helpers (Fase 1).
 */

/**
 * Recall@K for one query: |relevant ∩ retrieved_topK| / |relevant|
 * @param {string[]} retrievedIds ordered hit ids (top-K already sliced or not)
 * @param {string[]} relevantIds gold ids
 * @param {number} k
 */
export function recallAtK(retrievedIds, relevantIds, k = 5) {
  const relevant = new Set((relevantIds || []).filter(Boolean));
  if (relevant.size === 0) return 0;
  const top = (retrievedIds || []).slice(0, k);
  let hit = 0;
  for (const id of top) {
    if (relevant.has(id)) hit += 1;
  }
  return hit / relevant.size;
}

/**
 * Mean recall@K across cases.
 * @param {{ recall: number }[]} perQuery
 */
export function meanRecall(perQuery) {
  if (!perQuery.length) return 0;
  const sum = perQuery.reduce((acc, row) => acc + Number(row.recall || 0), 0);
  return sum / perQuery.length;
}

export const RECALL_GATE = 0.7;

/**
 * Reciprocal rank of the first relevant id (0 when none is retrieved).
 */
export function reciprocalRank(retrievedIds, relevantIds) {
  const relevant = new Set(relevantIds || []);
  const idx = (retrievedIds || []).findIndex((id) => relevant.has(id));
  return idx === -1 ? 0 : 1 / (idx + 1);
}

/**
 * nDCG@K with binary relevance: rewards putting relevant ids near the top.
 */
export function ndcgAtK(retrievedIds, relevantIds, k = 5) {
  const relevant = new Set(relevantIds || []);
  if (!relevant.size) return 0;
  let dcg = 0;
  (retrievedIds || []).slice(0, k).forEach((id, i) => {
    if (relevant.has(id)) dcg += 1 / Math.log2(i + 2);
  });
  let idcg = 0;
  for (let i = 0; i < Math.min(k, relevant.size); i += 1) idcg += 1 / Math.log2(i + 2);
  return idcg ? dcg / idcg : 0;
}

export function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}
