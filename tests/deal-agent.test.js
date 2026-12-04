import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetDealAgentGraphForTests,
  resumeDealAgent,
  runDealAgent,
} from '../src/agents/graph.js';
import { clearIdempotencyStore } from '../src/agents/tools/index.js';
import { DEAL_TOOL_NAMES } from '../src/mcp/server.js';

describe('deal agent graph', () => {
  beforeEach(() => {
    clearIdempotencyStore();
    resetDealAgentGraphForTests();
  });

  it('happy path lookup without interrupt', async () => {
    const result = await runDealAgent(
      { question: 'menor preço RTX 4070 com cupom', intent: 'lookup' },
      { threadId: 't_lookup_1' },
    );
    expect(result.interrupted).toBe(false);
    expect(result.answer).toBeTruthy();
    expect(result.lookup?.offers?.length).toBeGreaterThan(0);
  });

  it('pauses for HITL and resumes approval', async () => {
    const threadId = 't_hitl_1';
    const first = await runDealAgent({
      question: 'cotação RTX 4070 com desconto',
      intent: 'quote',
      discount_pct: 25,
      idempotency_key: 'hitl_quote_key_001',
      thread_id: threadId,
    });

    expect(first.interrupted).toBe(true);
    expect(first.interrupt?.[0]?.value?.type).toBe('discount_approval');

    const resumed = await resumeDealAgent(threadId, {
      approved: true,
      note: 'manager_ok',
    });
    expect(resumed.interrupted).toBe(false);
    expect(resumed.answer).toMatch(/aprovado|Cotação/i);
    expect(resumed.approval?.status).toBe('approved');
  });
});

describe('mcp tool surface', () => {
  it('lists the four deal tools', () => {
    expect(DEAL_TOOL_NAMES).toEqual([
      'priceLookup',
      'compareOptions',
      'createQuoteDraft',
      'requestDiscountApproval',
    ]);
  });
});
