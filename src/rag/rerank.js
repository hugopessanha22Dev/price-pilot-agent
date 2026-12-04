/**
 * Local embedding rerank (cosine). Vectors from MiniLM are L2-normalized,
 * so cosine similarity equals the dot product.
 */

export function cosineSimilarity(a, b) {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
}

/**
 * @param {object[]} hits
 * @param {number[]} queryVector
 * @param {number[][]} hitVectors parallel to hits
 * @param {{ limit?: number }} [options]
 */
export function rerankByCosine(hits, queryVector, hitVectors, { limit = 5 } = {}) {
  if (!hits?.length) return [];

  const scored = hits.map((hit, i) => {
    const vector = hitVectors[i];
    const semantic = cosineSimilarity(queryVector, vector);
    const lexical = Number(hit.score) || 0;
    // Blend lightly so pure lexical signal is not discarded when embeddings are flat
    const score = 0.85 * semantic + 0.15 * lexical;
    return {
      ...hit,
      score,
      sources: {
        ...(hit.sources || {}),
        semantic,
        rerank: score,
      },
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.max(1, limit));
  return top.map((hit, i) => ({ ...hit, rank: i + 1 }));
}
