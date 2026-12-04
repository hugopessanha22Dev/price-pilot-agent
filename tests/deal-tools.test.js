import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearIdempotencyStore,
  createQuoteDraft,
  priceLookup,
  requestDiscountApproval,
} from '../src/agents/tools/index.js';
import { appConfig } from '../src/config.js';

describe('deal tools', () => {
  beforeEach(() => {
    clearIdempotencyStore();
  });

  it('priceLookup returns cited offers from corpus', async () => {
    const result = await priceLookup({ query: 'RTX 4070 cupom', limit: 3 });
    expect(result.ok).toBe(true);
    expect(result.offers.length).toBeGreaterThan(0);
    expect(result.offers[0].chunk_id).toContain('::');
  });

  it('createQuoteDraft is idempotent', async () => {
    const key = 'idem_test_quote_001';
    const first = await createQuoteDraft({
      product_query: 'RTX 4070',
      discount_pct: 5,
      idempotency_key: key,
    });
    const second = await createQuoteDraft({
      product_query: 'RTX 4070',
      discount_pct: 5,
      idempotency_key: key,
    });
    expect(first.ok).toBe(true);
    expect(second.reused).toBe(true);
    expect(second.quote_id).toBe(first.quote_id);
  });

  it('requestDiscountApproval flags HITL above threshold', () => {
    const threshold = appConfig.agent.discountApprovalThresholdPct;
    const pending = requestDiscountApproval({
      quote_id: 'qt_x',
      discount_pct: threshold,
    });
    expect(pending.needs_approval).toBe(true);
    expect(pending.status).toBe('pending_approval');

    const auto = requestDiscountApproval({
      quote_id: 'qt_y',
      discount_pct: Math.max(0, threshold - 1),
    });
    expect(auto.needs_approval).toBe(false);
    expect(auto.status).toBe('auto_approved');
  });

  it('withToolTimeout fails fast on hung work', async () => {
    const { withToolTimeout } = await import('../src/agents/tools/timeout.js');
    const hung = new Promise(() => {});
    await expect(withToolTimeout(hung, 20, 'drill')).rejects.toMatchObject({
      code: 'timeout',
    });
  });
});
