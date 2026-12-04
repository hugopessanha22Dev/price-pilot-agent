/**
 * Dynamic context selection by character budget (post-rerank).
 */
import { appConfig } from '../config.js';

const DEFAULT_MAX_CONTEXT_CHARS = appConfig.limits.maxContextChars;

function estimateHitCost(hit) {
  const meta = hit.meta || {};
  const overhead = 120
    + String(hit.chunk_id || '').length
    + String(meta.doc_type || '').length
    + String(meta.category || '').length;
  return overhead + String(hit.text || '').length;
}

/**
 * Pick hits in score/rank order until the budget is exhausted.
 * @param {object[]} hits already ordered (best first)
 * @param {{ maxChars?: number }} [options]
 */
export function selectContextHits(hits, { maxChars = DEFAULT_MAX_CONTEXT_CHARS } = {}) {
  const budget = Math.max(500, Number(maxChars) || DEFAULT_MAX_CONTEXT_CHARS);
  const selected = [];
  let used = 0;

  for (const hit of hits || []) {
    const cost = estimateHitCost(hit);
    if (selected.length > 0 && used + cost > budget) break;
    if (selected.length === 0 && cost > budget) {
      // Always include at least the top hit (truncated by caller if needed)
      selected.push(hit);
      used += cost;
      break;
    }
    selected.push(hit);
    used += cost;
  }

  return {
    hits: selected,
    charsUsed: used,
    budget,
  };
}

