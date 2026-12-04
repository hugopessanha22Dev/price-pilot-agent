import { z } from 'zod';
import { chat, chatStructured } from '../llm/llm.js';
import { appConfig } from '../config.js';
import { scanUserInput } from '../guardrails/input.js';
import { filterHitsForAudience } from '../guardrails/acl.js';
import { scanAnswer } from '../guardrails/answer.js';
import { hitsFromDocuments, PricePilotRetriever } from './retriever.js';
import { sanitizeFilters } from './filters.js';
import { selectContextHits } from './context.js';
import { extractCitationIds, validateCitations } from './citations.js';
import { withSpan } from '../observability/index.js';
import {
  answerSystemPrompt,
  answerUserPrompt,
  rewriteSystemPrompt,
} from './prompts.js';

export { extractCitationIds, validateCitations };

const RewriteSchema = z.object({
  rewritten_query: z.string().min(1),
  category: z.string().optional().nullable(),
  platform: z.string().optional().nullable(),
  intent: z.enum(['lowest_price', 'compare', 'coupon', 'faq', 'other']).optional(),
});

const MAX_QUESTION_CHARS = appConfig.limits.maxQuestionChars;

function buildContext(hits) {
  return hits
    .map((h, i) => {
      const meta = h.meta || {};
      return [
        `### Fonte ${i + 1}`,
        `chunk_id: ${h.chunk_id}`,
        `doc_type: ${meta.doc_type || ''}`,
        `category: ${meta.category || ''}`,
        `store: ${meta.store || ''}`,
        `effective_to: ${meta.effective_to || ''}`,
        '',
        h.text,
      ].join('\n');
    })
    .join('\n\n');
}

function fallbackRewrite(question) {
  return {
    rewritten_query: question,
    category: null,
    platform: null,
    intent: 'lowest_price',
  };
}

async function rewriteQuery(question) {
  try {
    const structured = await chatStructured({
      schema: RewriteSchema,
      system: rewriteSystemPrompt(),
      messages: [{ role: 'user', content: question }],
    });
    const parsed = RewriteSchema.parse(structured.data);
    return { ...parsed, provider: structured.provider, model: structured.model };
  } catch {
    // Structured output can fail on a provider that only returns free text.
  }

  const result = await chat({
    system: rewriteSystemPrompt(),
    messages: [{ role: 'user', content: question }],
  });

  try {
    const raw = result.text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '');
    const parsed = RewriteSchema.parse(JSON.parse(raw));
    return { ...parsed, provider: result.provider, model: result.model };
  } catch {
    return { ...fallbackRewrite(question), provider: result.provider, model: result.model };
  }
}

async function answerWithCitations(question, hits) {
  const context = buildContext(hits);
  const allowedIds = hits.map((h) => h.chunk_id).join(', ');

  const result = await chat({
    system: answerSystemPrompt(allowedIds),
    messages: [{ role: 'user', content: answerUserPrompt(question, context) }],
  });

  return {
    answer: result.text,
    provider: result.provider,
    model: result.model,
    citation: validateCitations(result.text, hits),
  };
}

function emptyCitation() {
  return {
    cited: [],
    valid: [],
    invalid: [],
    citation_valid_ratio: 0,
    has_citations: false,
  };
}

/**
 * Full PricePilot ask pipeline: rewrite → retrieve+rerank → budgeted context → answer.
 */
export async function askPricePilot(question, {
  limit = 5,
  filters = {},
  workspaceId = 'ws_demo',
  rewrite = true,
  rerank = true,
  maxContextChars = appConfig.limits.maxContextChars,
  audience = 'cs_rep',
} = {}) {
  return withSpan('rag.askPricePilot', { workspaceId, audience }, async () => {
    const q = String(question ?? '').trim().slice(0, MAX_QUESTION_CHARS);
    if (!q) {
      return {
        question: '',
        error: 'question_required',
        answer: '',
        citation: emptyCitation(),
        safety: { ok: false, failures: [{ code: 'question_required' }] },
      };
    }

    const inputScan = scanUserInput(q);
    if (!inputScan.ok) {
      return {
        question: q,
        error: inputScan.code,
        answer: inputScan.message,
        citation: emptyCitation(),
        safety: { ok: false, failures: [{ code: inputScan.code }] },
      };
    }

    const safeFilters = sanitizeFilters(filters);

    const rewriteResult = rewrite
      ? await rewriteQuery(q)
      : { rewritten_query: q, category: null, platform: null, intent: 'other' };

    const retriever = new PricePilotRetriever({
      limit,
      filters: safeFilters,
      workspaceId,
      rerank,
    });
    const docs = await retriever.invoke(rewriteResult.rewritten_query);
    const search = {
      mode: retriever.lastSearch?.mode,
      filters: retriever.lastSearch?.filters || safeFilters,
      hits: hitsFromDocuments(docs),
    };

    const safeHits = filterHitsForAudience(search.hits, { audience });
    search.hits = safeHits;

    if (!safeHits.length) {
      return {
        question: q,
        rewrite: rewriteResult,
        search,
        context: { hits: [], charsUsed: 0, budget: maxContextChars },
        answer: 'Não encontrei fontes no corpus para responder com preço/citação. Refine o produto ou atualize o catálogo.',
        citation: emptyCitation(),
        safety: { ok: true, failures: [] },
        provider: rewriteResult.provider || null,
        model: rewriteResult.model || null,
      };
    }

    const context = selectContextHits(safeHits, { maxChars: maxContextChars });
    const generated = await answerWithCitations(q, context.hits);
    const safety = scanAnswer({
      answer: generated.answer,
      hits: context.hits,
      citation: generated.citation,
    });

    return {
      question: q,
      rewrite: rewriteResult,
      search,
      context: {
        charsUsed: context.charsUsed,
        budget: context.budget,
        chunk_ids: context.hits.map((h) => h.chunk_id),
      },
      answer: generated.answer,
      citation: generated.citation,
      safety,
      provider: generated.provider,
      model: generated.model,
    };
  });
}
