/**
 * Cross-encoder reranker (free, local, via Transformers.js / ONNX).
 *
 * Unlike the bi-encoder cosine "rerank" (query and chunk embedded separately),
 * a cross-encoder reads query and chunk together and outputs one relevance
 * logit per pair. It is slower, so it only scores the fused top-N candidates.
 *
 * Models (both free, no API key):
 * - Xenova/ms-marco-MiniLM-L-6-v2  small/fast, trained on English MS MARCO
 * - Xenova/bge-reranker-base       larger, XLM-RoBERTa based (multilingual vocab)
 */
import { AutoModelForSequenceClassification, AutoTokenizer } from '@xenova/transformers';
import { appConfig } from '../config.js';

const loaded = new Map();

export function crossEncoderModel(name) {
  return name || appConfig.rerank.model;
}

async function load(name) {
  const model = crossEncoderModel(name);
  if (!loaded.has(model)) {
    console.log(`Loading local cross-encoder: ${model}`);
    loaded.set(model, Promise.all([
      AutoTokenizer.from_pretrained(model),
      AutoModelForSequenceClassification.from_pretrained(model),
    ]).catch((err) => {
      // Do not cache failures: a later call may have network again.
      loaded.delete(model);
      throw err;
    }));
  }
  return loaded.get(model);
}

/**
 * Score (query, passage) pairs. Higher = more relevant. Returns raw logits,
 * which preserve ranking order (sigmoid is monotonic).
 * @param {string} query
 * @param {string[]} passages
 * @param {{ model?: string, batchSize?: number, maxChars?: number }} [options]
 * @returns {Promise<number[]>}
 */
export async function crossEncoderScores(query, passages, {
  model,
  batchSize = 8,
  maxChars = 1500,
} = {}) {
  if (!passages.length) return [];
  const [tokenizer, classifier] = await load(model);
  const scores = [];
  for (let i = 0; i < passages.length; i += batchSize) {
    const batch = passages.slice(i, i + batchSize).map((p) => String(p || '').slice(0, maxChars));
    const inputs = tokenizer(new Array(batch.length).fill(query), {
      text_pair: batch,
      padding: true,
      truncation: true,
    });
    const { logits } = await classifier(inputs);
    // logits shape: [batch, 1] for these rerankers.
    const width = logits.dims[1] || 1;
    for (let r = 0; r < batch.length; r += 1) scores.push(Number(logits.data[r * width]));
  }
  return scores;
}

/**
 * Reorder hits by cross-encoder score and keep the top `limit`.
 * @param {object[]} hits fused candidates (must have .text)
 */
export async function rerankWithCrossEncoder(query, hits, { limit = 5, model } = {}) {
  if (!hits?.length) return [];
  const scores = await crossEncoderScores(query, hits.map((h) => h.text), { model });
  return hits
    .map((hit, i) => ({
      ...hit,
      score: scores[i],
      sources: { ...(hit.sources || {}), fused: hit.score, cross: scores[i] },
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limit))
    .map((hit, i) => ({ ...hit, rank: i + 1 }));
}
