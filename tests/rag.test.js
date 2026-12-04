import { describe, it, expect } from 'vitest';
import { extractCitationIds, validateCitations } from '../src/rag/rag.js';

describe('citation helpers', () => {
  it('extracts cite ids', () => {
    const text = 'Loja C por R$3699 [cite:offer-gpu-lojas::0] e cupom [cite:coupons-active::0].';
    expect(extractCitationIds(text)).toEqual(['offer-gpu-lojas::0', 'coupons-active::0']);
  });

  it('splits comma-separated cite ids', () => {
    expect(extractCitationIds('x [cite:a::0, b::1]')).toEqual(['a::0', 'b::1']);
  });

  it('validates against hits', () => {
    const hits = [{ chunk_id: 'offer-gpu-lojas::0' }, { chunk_id: 'coupons-active::0' }];
    const ok = validateCitations('Preço [cite:offer-gpu-lojas::0]', hits);
    expect(ok.invalid).toEqual([]);
    expect(ok.valid).toEqual(['offer-gpu-lojas::0']);

    const bad = validateCitations('Preço [cite:fake::0]', hits);
    expect(bad.invalid).toEqual(['fake::0']);
  });
});
