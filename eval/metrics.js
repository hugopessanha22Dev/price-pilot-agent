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
