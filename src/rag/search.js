import fs from 'node:fs/promises';
import { INDEX_PATH } from './corpus.js';
import { buildBm25Index } from './bm25.js';
import { localEmbeddings } from './embeddings.js';
import { getPool } from './db.js';
import { appConfig } from '../config.js';
import { sanitizeFilters, isAllowedFilterKey } from './filters.js';
import { rerankByCosine } from './rerank.js';
import {
  TIME_BOUND_DOC_TYPES,
  isValidOn,
  normalizeAsOf,
  todayIso,
} from './validity.js';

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
 * Hybrid BM25 (+ optional pgvector) with local embedding rerank.
 *
 * Filtering happens BEFORE ranking, on both the lexical and the vector side:
 * - workspace_id must match exactly (chunks without one are never shared);
 * - time-bound docs (offer/coupon/gift_card) must be valid on `asOf`
 *   (defaults to today; pass `validity: false` only for ablations).
 */
export async function hybridSearch(query, {
  limit = 5,
  retrieveLimit,
  filters = {},
  workspaceId = 'ws_demo',
  rerank = true,
  asOf,
  validity = true,
} = {}) {
  const maxLimit = appConfig.limits.maxSearchLimit;
  const safeLimit = Math.min(maxLimit, Math.max(1, Number(limit) || 5));
  const candidateCount = Math.min(
    maxLimit * 2,
    Math.max(safeLimit, Number(retrieveLimit) || safeLimit * 4),
  );
  const safeFilters = sanitizeFilters(filters);
  const safeWorkspace = String(workspaceId || 'ws_demo').slice(0, 64);
  const effectiveAsOf = validity ? (normalizeAsOf(asOf) || todayIso()) : null;

  const allChunks = await loadLocalChunks();
  const chunks = allChunks.filter((c) => {
    const meta = c.meta || {};
    // Fail closed: a chunk with no workspace_id belongs to nobody.
    if (meta.workspace_id !== safeWorkspace) return false;
    if (!isValidOn(meta, effectiveAsOf)) return false;
    return matchesFilters(meta, safeFilters);
  });

  const bm25 = buildBm25Index(chunks);
  const lexical = bm25.score(query).slice(0, candidateCount).map((r) => ({
    chunk_id: r.chunk_id,
    score: r.score,
    sources: { bm25: r.score },
  }));

  let vector = [];
  const pool = getPool();
  if (pool) {
    try {
      const qVec = await localEmbeddings().embedQuery(query);
      const filterEntries = Object.entries(safeFilters);
      const params = [JSON.stringify(qVec), safeWorkspace, candidateCount];
      let where = `meta->>'workspace_id' = $2 AND embedding IS NOT NULL`;
      for (const [key, value] of filterEntries) {
        // key already allowlisted — still bind as JSON path via validated identifier
        params.push(value);
        where += ` AND meta->>'${key}' = $${params.length}`;
      }
      if (effectiveAsOf) {
        // ISO dates compare correctly as text.
        params.push(effectiveAsOf);
        const asOfParam = `$${params.length}`;
        params.push(TIME_BOUND_DOC_TYPES);
        const typesParam = `$${params.length}`;
        where += ` AND (NOT (meta->>'doc_type' = ANY(${typesParam}::text[]))`
          + ` OR ((meta->>'effective_from' IS NULL OR meta->>'effective_from' <= ${asOfParam})`
          + ` AND (meta->>'effective_to' IS NULL OR meta->>'effective_to' >= ${asOfParam})))`;
      }
      const { rows } = await pool.query(
        `SELECT chunk_id, 1 - (embedding <=> $1::vector) AS score
         FROM chunks
         WHERE ${where}
         ORDER BY embedding <=> $1::vector
         LIMIT $3`,
        params,
      );
      vector = rows.map((r) => ({
        chunk_id: r.chunk_id,
        score: Number(r.score),
        sources: { vector: Number(r.score) },
      }));
    } catch {
      vector = [];
    }
  }

  const lists = vector.length ? [lexical, vector] : [lexical];
  const fused = rrfFuse(lists).slice(0, candidateCount);
  const byId = new Map(chunks.map((c) => [c.chunk_id, c]));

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

  let mode = vector.length ? 'hybrid' : 'bm25_only';

  if (rerank && hits.length > 1) {
    try {
      const embeddings = localEmbeddings();
      const queryVector = await embeddings.embedQuery(query);
      const hitVectors = await embeddings.embedDocuments(hits.map((h) => h.text.slice(0, 2000)));
      hits = rerankByCosine(hits, queryVector, hitVectors, { limit: safeLimit });
      mode = `${mode}+rerank`;
    } catch {
      hits = hits.slice(0, safeLimit).map((h, i) => ({ ...h, rank: i + 1 }));
    }
  } else {
    hits = hits.slice(0, safeLimit).map((h, i) => ({ ...h, rank: i + 1 }));
  }

  return {
    mode,
    filters: safeFilters,
    as_of: effectiveAsOf,
    hits,
  };
}
