import fs from 'node:fs/promises';
import { INDEX_PATH } from './corpus.js';
import { buildBm25Index, tokenize } from './bm25.js';
import { localEmbeddings } from './embeddings.js';
import { getPool } from './db.js';
import { appConfig } from '../config.js';
import { sanitizeFilters, isAllowedFilterKey } from './filters.js';
import { rerankByCosine } from './rerank.js';
import { rerankWithCrossEncoder } from './crossEncoder.js';
import {
  TIME_BOUND_DOC_TYPES,
  isValidOn,
  normalizeAsOf,
  todayIso,
} from './validity.js';

const RERANK_MODES = new Set(['none', 'cosine', 'cross']);

function rrfFuse(rankLists, { k = 60 } = {}) {
  const scores = new Map();
  for (const list of rankLists) {
    list.forEach((item, idx) => {
      const id = item.chunk_id;
      const add = 1 / (k + idx + 1);
      const prev = scores.get(id) || { chunk_id: id, score: 0, sources: {} };
      prev.score += add;
      prev.sources = { ...prev.sources, ...item.sources };
      scores.set(id, prev);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score);
}

function matchesFilters(meta, filters = {}) {
  for (const [key, value] of Object.entries(filters)) {
    if (value == null || value === '') continue;
    if (!isAllowedFilterKey(key)) continue;
    if (String(meta?.[key] ?? '') !== String(value)) return false;
  }
  return true;
}

export async function loadLocalChunks() {
  const raw = await fs.readFile(INDEX_PATH, 'utf8');
  const index = JSON.parse(raw);
  return index.chunks || [];
}

/**
 * Same pre-ranking filters as the in-memory path, expressed in SQL.
 * Filter keys are allowlisted by sanitizeFilters; every value is a bind param.
 */
function pgWhere({ workspaceId, filters, asOf }, params) {
  params.push(workspaceId);
  let where = `meta->>'workspace_id' = $${params.length}`;
  for (const [key, value] of Object.entries(filters)) {
    params.push(value);
    where += ` AND meta->>'${key}' = $${params.length}`;
  }
  if (asOf) {
    // ISO dates compare correctly as text.
    params.push(asOf);
    const asOfParam = `$${params.length}`;
    params.push(TIME_BOUND_DOC_TYPES);
    const typesParam = `$${params.length}`;
    where += ` AND (NOT (meta->>'doc_type' = ANY(${typesParam}::text[]))`
      + ` OR ((meta->>'effective_from' IS NULL OR meta->>'effective_from' <= ${asOfParam})`
      + ` AND (meta->>'effective_to' IS NULL OR meta->>'effective_to' >= ${asOfParam})))`;
  }
  return where;
}

function lexicalBm25(chunks, query, n) {
  return buildBm25Index(chunks).score(query).slice(0, n).map((r) => ({
    chunk_id: r.chunk_id,
    score: r.score,
    sources: { bm25: r.score },
  }));
}

/**
 * Postgres full-text search (portuguese stemming, GIN index on chunks.tsv).
 * Terms are OR-ed so ranking behaves like BM25 rather than requiring every word.
 */
async function lexicalPg(pool, query, scope, n) {
  const terms = [...new Set(tokenize(query).map((t) => t.replace(/[^a-z0-9]/g, '')).filter((t) => t.length > 1))];
  if (!terms.length) return [];
  const params = [terms.join(' | '), n];
  const where = pgWhere(scope, params);
  const { rows } = await pool.query(
    `SELECT chunk_id, ts_rank_cd(tsv, q) AS score
     FROM chunks, to_tsquery('portuguese', $1) AS q
     WHERE tsv @@ q AND ${where}
     ORDER BY score DESC
     LIMIT $2`,
    params,
  );
  return rows.map((r) => ({ chunk_id: r.chunk_id, score: Number(r.score), sources: { fts: Number(r.score) } }));
}

async function vectorPg(pool, query, scope, n) {
  const qVec = await localEmbeddings().embedQuery(query);
  const params = [JSON.stringify(qVec), n];
  const where = pgWhere(scope, params);
  const { rows } = await pool.query(
    `SELECT chunk_id, 1 - (embedding <=> $1::vector) AS score
     FROM chunks
     WHERE embedding IS NOT NULL AND ${where}
     ORDER BY embedding <=> $1::vector
     LIMIT $2`,
    params,
  );
  return rows.map((r) => ({ chunk_id: r.chunk_id, score: Number(r.score), sources: { vector: Number(r.score) } }));
}

function resolveRerankMode(rerank) {
  if (rerank === false) return 'none';
  if (rerank === true || rerank == null) return appConfig.rerank.mode;
  return RERANK_MODES.has(rerank) ? rerank : appConfig.rerank.mode;
}

/**
 * Hybrid retrieval: lexical (BM25 in memory, or Postgres FTS) + pgvector,
 * fused with RRF, then optionally reranked (cross-encoder by default).
 *
 * Filtering happens BEFORE ranking, on every retriever:
 * - workspace_id must match exactly (chunks without one are never shared);
 * - time-bound docs (offer/coupon/gift_card) must be valid on `asOf`
 *   (defaults to today; pass `validity: false` only for ablations).
 *
 * Options for ablations:
 * - lexical: 'auto' (LEXICAL_RETRIEVER, default bm25) | 'bm25' | 'pg' | 'none'
 * - vector:  'auto' (when DATABASE_URL) | true | false
 * - rerank:  true (config default) | false | 'none' | 'cosine' | 'cross'
 *
 * A stage that fails is skipped and reported in `errors`; it never fails the query.
 */
export async function hybridSearch(query, {
  limit = 5,
  retrieveLimit,
  filters = {},
  workspaceId = 'ws_demo',
  rerank = true,
  rerankModel,
  lexical = 'auto',
  vector = 'auto',
  asOf,
  validity = true,
} = {}) {
  const maxLimit = appConfig.limits.maxSearchLimit;
  const safeLimit = Math.min(maxLimit, Math.max(1, Number(limit) || 5));
  const candidateCount = Math.min(
    maxLimit * 2,
    Math.max(safeLimit, Number(retrieveLimit) || appConfig.rerank.candidates),
  );
  const safeFilters = sanitizeFilters(filters);
  const safeWorkspace = String(workspaceId || 'ws_demo').slice(0, 64);
  const effectiveAsOf = validity ? (normalizeAsOf(asOf) || todayIso()) : null;
  const scope = { workspaceId: safeWorkspace, filters: safeFilters, asOf: effectiveAsOf };

  const allChunks = await loadLocalChunks();
  const chunks = allChunks.filter((c) => {
    const meta = c.meta || {};
    // Fail closed: a chunk with no workspace_id belongs to nobody.
    if (meta.workspace_id !== safeWorkspace) return false;
    if (!isValidOn(meta, effectiveAsOf)) return false;
    return matchesFilters(meta, safeFilters);
  });
  const byId = new Map(chunks.map((c) => [c.chunk_id, c]));

  const pool = getPool();
  const errors = [];
  const timings = {};
  const stages = [];
  const lists = [];

  const lexicalMode = lexical === 'auto' ? appConfig.retrieval.lexical : lexical;
  const t0 = Date.now();
  if (lexicalMode === 'pg' && pool) {
    try {
      lists.push(await lexicalPg(pool, query, scope, candidateCount));
      stages.push('fts');
    } catch (err) {
      errors.push({ stage: 'fts', message: err.message });
      lists.push(lexicalBm25(chunks, query, candidateCount));
      stages.push('bm25');
    }
  } else if (lexicalMode !== 'none') {
    lists.push(lexicalBm25(chunks, query, candidateCount));
    stages.push('bm25');
  }
  timings.lexical_ms = Date.now() - t0;

  const useVector = vector === 'auto' ? Boolean(pool) : Boolean(vector) && Boolean(pool);
  if (useVector) {
    const t1 = Date.now();
    try {
      lists.push(await vectorPg(pool, query, scope, candidateCount));
      stages.push('vector');
    } catch (err) {
      errors.push({ stage: 'vector', message: err.message });
    }
    timings.vector_ms = Date.now() - t1;
  }

  const fused = rrfFuse(lists).slice(0, candidateCount);
  let hits = fused.map((hit, i) => {
    const chunk = byId.get(hit.chunk_id);
    return {
      rank: i + 1,
      chunk_id: hit.chunk_id,
      score: hit.score,
      sources: hit.sources,
      doc_id: chunk?.doc_id,
      file: chunk?.file,
      meta: chunk?.meta,
      text: chunk?.text,
    };
  }).filter((h) => h.text);

  const rerankMode = resolveRerankMode(rerank);
  let reranked = false;
  if (rerankMode !== 'none' && hits.length > 1) {
    const t2 = Date.now();
    try {
      if (rerankMode === 'cross') {
        hits = await rerankWithCrossEncoder(query, hits, { limit: safeLimit, model: rerankModel });
      } else {
        const embeddings = localEmbeddings();
        const queryVector = await embeddings.embedQuery(query);
        const hitVectors = await embeddings.embedDocuments(hits.map((h) => h.text.slice(0, 2000)));
        hits = rerankByCosine(hits, queryVector, hitVectors, { limit: safeLimit });
      }
      reranked = true;
      stages.push(rerankMode);
    } catch (err) {
      errors.push({ stage: rerankMode, message: err.message });
    }
    timings.rerank_ms = Date.now() - t2;
  }
  if (!reranked) {
    hits = hits.slice(0, safeLimit).map((h, i) => ({ ...h, rank: i + 1 }));
  }

  return {
    mode: stages.join('+') || 'none',
    filters: safeFilters,
    as_of: effectiveAsOf,
    hits,
    timings,
    errors,
  };
}
