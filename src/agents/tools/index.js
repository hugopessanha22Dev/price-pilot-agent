/**
 * Deal tools shared by the LangGraph agent and MCP server (DRY).
 */
import { randomUUID } from 'node:crypto';
import { appConfig } from '../../config.js';
import { PricePilotRetriever } from '../../rag/retriever.js';
import { sanitizeFilters } from '../../rag/filters.js';
import {
  clearIdempotencyStore,
  getIdempotent,
  sanitizeIdempotencyKey,
  setIdempotent,
} from './idempotency.js';
import {
  CompareOptionsInput,
  CompareOptionsOutput,
  CreateQuoteDraftInput,
  CreateQuoteDraftOutput,
  PriceLookupInput,
  PriceLookupOutput,
  RequestDiscountApprovalInput,
  RequestDiscountApprovalOutput,
} from './schemas.js';
import { withToolTimeout } from './timeout.js';

export {
  clearIdempotencyStore,
};

function excerpt(text, max = 280) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max)}…`;
}

async function runPriceLookup(rawInput) {
  const input = PriceLookupInput.parse(rawInput);
  const filters = sanitizeFilters({ category: input.category });
  const retriever = new PricePilotRetriever({
    limit: input.limit,
    filters,
    rerank: true,
  });
  await retriever.invoke(input.query);
  const result = retriever.lastSearch || { mode: 'bm25_only', hits: [] };

  const offers = (result.hits || []).map((h) => ({
    chunk_id: h.chunk_id,
    doc_id: h.doc_id,
    score: h.score,
    excerpt: excerpt(h.text),
  }));

  return PriceLookupOutput.parse({
    ok: true,
    query: input.query,
    mode: result.mode,
    offers,
  });
}

export async function priceLookup(rawInput, { timeoutMs } = {}) {
  try {
    return await withToolTimeout(runPriceLookup(rawInput), timeoutMs, 'priceLookup');
  } catch (err) {
    return PriceLookupOutput.parse({
      ok: false,
      query: String(rawInput?.query || ''),
      offers: [],
      error: err.code === 'timeout' ? 'timeout' : (err.message || 'priceLookup_failed'),
    });
  }
}

export async function compareOptions(rawInput, { timeoutMs } = {}) {
  try {
    const input = CompareOptionsInput.parse(rawInput);
    const [left, right] = await withToolTimeout(
      Promise.all([
        priceLookup({ query: input.left_query, limit: input.limit }),
        priceLookup({ query: input.right_query, limit: input.limit }),
      ]),
      timeoutMs,
      'compareOptions',
    );

    const summary = `Comparação: "${input.left_query}" (${left.offers.length} fontes) vs "${input.right_query}" (${right.offers.length} fontes). Use as citações; não invente preço.`;
    return CompareOptionsOutput.parse({
      ok: left.ok && right.ok,
      left,
      right,
      summary,
      error: left.ok && right.ok ? undefined : 'compare_partial_failure',
    });
  } catch (err) {
    return CompareOptionsOutput.parse({
      ok: false,
      left: { ok: false, query: '', offers: [], error: 'unavailable' },
      right: { ok: false, query: '', offers: [], error: 'unavailable' },
      summary: 'Comparação indisponível',
      error: err.code === 'timeout' ? 'timeout' : (err.message || 'compare_failed'),
    });
  }
}

export async function createQuoteDraft(rawInput) {
  try {
    const input = CreateQuoteDraftInput.parse(rawInput);
    const key = sanitizeIdempotencyKey(input.idempotency_key);
    const existing = getIdempotent(key);
    if (existing) {
      return CreateQuoteDraftOutput.parse({ ...existing, reused: true, ok: true });
    }

    let sourceChunkId = input.chunk_id || null;
    if (!sourceChunkId) {
      const lookup = await priceLookup({ query: input.product_query, limit: 1 });
      sourceChunkId = lookup.offers[0]?.chunk_id || null;
    }

    const draft = {
      ok: true,
      quote_id: `qt_${randomUUID().slice(0, 8)}`,
      idempotency_key: key,
      reused: false,
      product_query: input.product_query,
      source_chunk_id: sourceChunkId,
      discount_pct: input.discount_pct,
      currency: input.currency,
      created_at: new Date().toISOString(),
    };

    setIdempotent(key, draft);
    return CreateQuoteDraftOutput.parse(draft);
  } catch (err) {
    return CreateQuoteDraftOutput.parse({
      ok: false,
      quote_id: 'qt_error',
      idempotency_key: sanitizeIdempotencyKey(rawInput?.idempotency_key || 'invalid'),
      reused: false,
      product_query: String(rawInput?.product_query || ''),
      source_chunk_id: null,
      discount_pct: 0,
      currency: 'BRL',
      created_at: new Date().toISOString(),
      error: err.message || 'quote_failed',
    });
  }
}

export function requestDiscountApproval(rawInput) {
  try {
    const input = RequestDiscountApprovalInput.parse(rawInput);
    const threshold = appConfig.agent.discountApprovalThresholdPct;
    const needsApproval = input.discount_pct >= threshold;

    return RequestDiscountApprovalOutput.parse({
      ok: true,
      quote_id: input.quote_id,
      discount_pct: input.discount_pct,
      needs_approval: needsApproval,
      threshold_pct: threshold,
      status: needsApproval ? 'pending_approval' : 'auto_approved',
    });
  } catch (err) {
    return RequestDiscountApprovalOutput.parse({
      ok: false,
      quote_id: String(rawInput?.quote_id || 'unknown'),
      discount_pct: Number(rawInput?.discount_pct) || 0,
      needs_approval: false,
      threshold_pct: appConfig.agent.discountApprovalThresholdPct,
      status: 'rejected',
      error: err.message || 'approval_failed',
    });
  }
}

export const DEAL_TOOL_NAMES = Object.freeze([
  'priceLookup',
  'compareOptions',
  'createQuoteDraft',
  'requestDiscountApproval',
]);

const dealToolHandlers = Object.freeze({
  priceLookup,
  compareOptions,
  createQuoteDraft,
  requestDiscountApproval,
});
