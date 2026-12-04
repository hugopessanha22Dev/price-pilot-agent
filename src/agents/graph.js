/**
 * PricePilot deal agent — LangGraph StateGraph + MemorySaver + HITL.
 */
import {
  Command,
  END,
  MemorySaver,
  START,
  StateGraph,
  StateSchema,
  interrupt,
} from '@langchain/langgraph';
import { z } from 'zod';
import { appConfig } from '../config.js';
import {
  compareOptionsTool,
  createQuoteDraftTool,
  invokeDealTool,
  priceLookupTool,
  requestDiscountApprovalTool,
} from './tools/langchain.js';

const DealState = new StateSchema({
  question: z.string().default(''),
  threadIntent: z.enum(['lookup', 'compare', 'quote']).default('lookup'),
  leftQuery: z.string().nullable().default(null),
  rightQuery: z.string().nullable().default(null),
  discountPct: z.number().default(0),
  idempotencyKey: z.string().nullable().default(null),
  lookup: z.any().nullable().default(null),
  comparison: z.any().nullable().default(null),
  quote: z.any().nullable().default(null),
  approval: z.any().nullable().default(null),
  humanDecision: z.any().nullable().default(null),
  answer: z.string().nullable().default(null),
  error: z.string().nullable().default(null),
});

function detectIntent(question) {
  const q = question.toLowerCase();
  if (q.includes('compar') || q.includes(' vs ') || q.includes(' versus ')) return 'compare';
  if (q.includes('quote') || q.includes('cotação') || q.includes('desconto')) return 'quote';
  return 'lookup';
}

async function retrieveAndTools(state) {
  const question = String(state.question || '').trim();
  if (!question) {
    return { error: 'question_required', answer: 'Pergunta obrigatória.' };
  }

  const intent = state.threadIntent || detectIntent(question);
  const updates = { threadIntent: intent, error: null };

  if (intent === 'compare') {
    const parts = question.split(/\bvs\b|\bversus\b|,/i).map((s) => s.trim()).filter(Boolean);
    const left = state.leftQuery || parts[0] || question;
    const right = state.rightQuery || parts[1] || question;
    const comparison = await invokeDealTool(compareOptionsTool, {
      left_query: left,
      right_query: right,
      limit: 3,
    });
    return {
      ...updates,
      leftQuery: left,
      rightQuery: right,
      comparison,
      lookup: comparison.left,
    };
  }

  const lookup = await invokeDealTool(priceLookupTool, { query: question, limit: 5 });
  updates.lookup = lookup;

  if (intent === 'quote') {
    const key = state.idempotencyKey || `auto_${Buffer.from(question).toString('base64url').slice(0, 24)}`;
    const quote = await invokeDealTool(createQuoteDraftTool, {
      product_query: question,
      chunk_id: lookup.offers?.[0]?.chunk_id,
      discount_pct: state.discountPct || 0,
      idempotency_key: key,
    });
    const approval = await invokeDealTool(requestDiscountApprovalTool, {
      quote_id: quote.quote_id,
      discount_pct: quote.discount_pct,
      reason: 'agent_quote',
    });
    return {
      ...updates,
      idempotencyKey: key,
      quote,
      approval,
    };
  }

  return updates;
}

function routeAfterTools(state) {
  if (state.error) return 'composeAnswer';
  if (state.approval?.needs_approval && !state.humanDecision) return 'humanApproval';
  return 'composeAnswer';
}

async function humanApproval(state) {
  const decision = interrupt({
    type: 'discount_approval',
    quote_id: state.quote?.quote_id,
    discount_pct: state.approval?.discount_pct,
    threshold_pct: state.approval?.threshold_pct || appConfig.agent.discountApprovalThresholdPct,
    instruction: 'Aprovar desconto acima do threshold? Responda { approved: true|false, note?: string }',
  });

  const approved = Boolean(decision?.approved);
  return {
    humanDecision: decision,
    approval: {
      ...state.approval,
      status: approved ? 'approved' : 'rejected',
      needs_approval: false,
    },
  };
}

function composeAnswer(state) {
  if (state.error) {
    return { answer: `Não foi possível concluir: ${state.error}` };
  }

  if (state.approval?.status === 'rejected') {
    return {
      answer: `Desconto ${state.approval.discount_pct}% rejeitado para quote ${state.quote?.quote_id}. Sem alteração de preço.`,
    };
  }

  if (state.comparison?.ok) {
    const leftIds = (state.comparison.left.offers || []).map((o) => o.chunk_id).slice(0, 2);
    const rightIds = (state.comparison.right.offers || []).map((o) => o.chunk_id).slice(0, 2);
    return {
      answer: [
        state.comparison.summary,
        leftIds.length ? `Fontes A: ${leftIds.map((id) => `[cite:${id}]`).join(' ')}` : '',
        rightIds.length ? `Fontes B: ${rightIds.map((id) => `[cite:${id}]`).join(' ')}` : '',
      ].filter(Boolean).join('\n'),
    };
  }

  if (state.quote?.ok) {
    const cite = state.quote.source_chunk_id ? `[cite:${state.quote.source_chunk_id}]` : '(sem chunk)';
    const approvalNote = state.approval?.status === 'approved'
      ? `Desconto ${state.quote.discount_pct}% aprovado.`
      : state.approval?.status === 'auto_approved'
        ? `Desconto ${state.quote.discount_pct}% auto-aprovado (< threshold).`
        : '';
    return {
      answer: [
        `Cotação ${state.quote.quote_id} para "${state.quote.product_query}" ${cite}.`,
        approvalNote,
        state.quote.reused ? 'Draft reutilizado (idempotency).' : '',
      ].filter(Boolean).join(' '),
    };
  }

  const offers = state.lookup?.offers || [];
  if (!offers.length) {
    return { answer: 'Não encontrei ofertas no corpus para esta pergunta.' };
  }

  const lines = offers.slice(0, 3).map((o, i) => (
    `${i + 1}. ${o.chunk_id} — ${o.excerpt} [cite:${o.chunk_id}]`
  ));
  return {
    answer: [`Lookup (${state.lookup.mode || 'search'}):`, ...lines].join('\n'),
  };
}

function buildGraph() {
  return new StateGraph(DealState)
    .addNode('retrieveAndTools', retrieveAndTools)
    .addNode('humanApproval', humanApproval)
    .addNode('composeAnswer', composeAnswer)
    .addEdge(START, 'retrieveAndTools')
    .addConditionalEdges('retrieveAndTools', routeAfterTools, {
      humanApproval: 'humanApproval',
      composeAnswer: 'composeAnswer',
    })
    .addEdge('humanApproval', 'composeAnswer')
    .addEdge('composeAnswer', END)
    .compile({ checkpointer: new MemorySaver() });
}

let compiledGraph;

function getDealAgentGraph() {
  if (!compiledGraph) compiledGraph = buildGraph();
  return compiledGraph;
}

/** Test helper to rebuild graph with fresh checkpointer semantics if needed */
export function resetDealAgentGraphForTests() {
  compiledGraph = buildGraph();
}

export async function runDealAgent(input, { threadId } = {}) {
  const graph = getDealAgentGraph();
  const question = String(input.question || input.q || '').trim();
  const config = {
    configurable: {
      thread_id: String(threadId || input.thread_id || `deal_${Date.now()}`),
    },
  };

  const result = await graph.invoke({
    question,
    threadIntent: input.intent || detectIntent(question),
    leftQuery: input.left_query || null,
    rightQuery: input.right_query || null,
    discountPct: Number(input.discount_pct) || 0,
    idempotencyKey: input.idempotency_key || null,
  }, config);

  return {
    thread_id: config.configurable.thread_id,
    interrupted: Boolean(result.__interrupt__?.length),
    interrupt: result.__interrupt__ || null,
    answer: result.answer,
    lookup: result.lookup,
    comparison: result.comparison,
    quote: result.quote,
    approval: result.approval,
    humanDecision: result.humanDecision,
    error: result.error,
  };
}

export async function resumeDealAgent(threadId, decision) {
  const graph = getDealAgentGraph();
  const config = { configurable: { thread_id: String(threadId) } };
  const result = await graph.invoke(new Command({ resume: decision }), config);
  return {
    thread_id: threadId,
    interrupted: Boolean(result.__interrupt__?.length),
    interrupt: result.__interrupt__ || null,
    answer: result.answer,
    quote: result.quote,
    approval: result.approval,
    humanDecision: result.humanDecision,
    error: result.error,
  };
}

