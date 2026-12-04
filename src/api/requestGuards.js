/**
 * HTTP trust-boundary guards (CC-SEC-01).
 */
import { appConfig } from '../config.js';
import { sanitizeFilters } from '../rag/filters.js';

const MAX_BODY_BYTES = appConfig.limits.maxBodyBytes;
export const MAX_LIMIT = appConfig.limits.maxSearchLimit;
export const MAX_QUESTION_CHARS = appConfig.limits.maxQuestionChars;

/**
 * @returns {Promise<{ ok: true, value: object } | { ok: false, status: number, error: string }>}
 */
export async function readJsonBody(req, { maxBytes = MAX_BODY_BYTES } = {}) {
  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      return { ok: false, status: 413, error: 'payload_too_large' };
    }
    chunks.push(chunk);
  }

  if (!chunks.length) return { ok: true, value: {} };

  try {
    const text = Buffer.concat(chunks).toString('utf8');
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, status: 400, error: 'invalid_json_object' };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, status: 400, error: 'invalid_json' };
  }
}

export function parseAskRequest(body) {
  const question = String(body.question ?? body.q ?? '').trim();
  if (!question) {
    return { ok: false, status: 400, error: 'question_required' };
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return { ok: false, status: 400, error: 'question_too_long' };
  }

  let limit = Number(body.limit ?? 5);
  if (!Number.isFinite(limit)) limit = 5;
  limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit)));

  return {
    ok: true,
    value: {
      question,
      limit,
      filters: sanitizeFilters(body.filters),
      rewrite: body.rewrite !== false,
      rerank: body.rerank !== false,
    },
  };
}

export function parseAgentRequest(body) {
  const question = String(body.question ?? body.q ?? '').trim();
  if (!question) {
    return { ok: false, status: 400, error: 'question_required' };
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return { ok: false, status: 400, error: 'question_too_long' };
  }

  let discountPct = Number(body.discount_pct ?? 0);
  if (!Number.isFinite(discountPct)) discountPct = 0;
  discountPct = Math.min(80, Math.max(0, discountPct));

  const intent = ['lookup', 'compare', 'quote'].includes(body.intent)
    ? body.intent
    : undefined;

  return {
    ok: true,
    value: {
      question,
      intent,
      discount_pct: discountPct,
      idempotency_key: body.idempotency_key
        ? String(body.idempotency_key).slice(0, 128)
        : undefined,
      thread_id: body.thread_id ? String(body.thread_id).slice(0, 128) : undefined,
    },
  };
}

export function parseAgentResumeRequest(body) {
  const threadId = String(body.thread_id || '').trim();
  if (!threadId) {
    return { ok: false, status: 400, error: 'thread_id_required' };
  }
  return {
    ok: true,
    value: {
      thread_id: threadId.slice(0, 128),
      decision: {
        approved: Boolean(body.approved),
        note: body.note ? String(body.note).slice(0, 500) : undefined,
      },
    },
  };
}
