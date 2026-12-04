import { afterEach, describe, expect, it, vi } from 'vitest';
import { isValidOn, normalizeAsOf, todayIso } from '../src/rag/validity.js';

describe('validity window', () => {
  const offer = { doc_type: 'offer', effective_from: '2026-12-01', effective_to: '2026-12-31' };

  it('keeps an offer inside its window (bounds inclusive)', () => {
    expect(isValidOn(offer, '2026-12-01')).toBe(true);
    expect(isValidOn(offer, '2026-12-15')).toBe(true);
    expect(isValidOn(offer, '2026-12-31')).toBe(true);
  });

  it('drops expired and not-yet-active time-bound docs', () => {
    expect(isValidOn(offer, '2027-01-01')).toBe(false);
    expect(isValidOn(offer, '2026-11-30')).toBe(false);
    expect(isValidOn({ ...offer, doc_type: 'coupon' }, '2027-01-01')).toBe(false);
  });

  it('never filters timeless doc types such as product specs or policies', () => {
    expect(isValidOn({ ...offer, doc_type: 'product' }, '2030-01-01')).toBe(true);
    expect(isValidOn({ ...offer, doc_type: 'policy' }, '2030-01-01')).toBe(true);
  });

  it('treats missing dates as open-ended', () => {
    expect(isValidOn({ doc_type: 'offer' }, '2030-01-01')).toBe(true);
    expect(isValidOn({ doc_type: 'offer', effective_to: '2026-12-31' }, '2020-01-01')).toBe(true);
  });

  it('is a no-op when asOf is null (validity disabled)', () => {
    expect(isValidOn(offer, null)).toBe(true);
  });
});

describe('normalizeAsOf', () => {
  it('accepts ISO dates and rejects anything else', () => {
    expect(normalizeAsOf('2026-12-04')).toBe('2026-12-04');
    expect(normalizeAsOf('2026-12-04T10:00:00Z')).toBe('2026-12-04');
    expect(normalizeAsOf("2026-12-04' OR 1=1")).toBe('2026-12-04');
    expect(normalizeAsOf('ontem')).toBeNull();
    expect(normalizeAsOf('')).toBeNull();
    expect(normalizeAsOf(undefined)).toBeNull();
  });
});

describe('todayIso', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('honours PRICEPILOT_AS_OF for reproducible runs', () => {
    vi.stubEnv('PRICEPILOT_AS_OF', '2026-12-04');
    expect(todayIso()).toBe('2026-12-04');
  });

  it('returns a YYYY-MM-DD date otherwise', () => {
    vi.stubEnv('PRICEPILOT_AS_OF', '');
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
