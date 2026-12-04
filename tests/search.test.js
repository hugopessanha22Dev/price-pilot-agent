import { describe, it, expect } from 'vitest';
import { tokenize, buildBm25Index } from '../src/rag/bm25.js';

describe('BM25', () => {
  it('tokenizes and ranks relevant chunk higher', () => {
    const chunks = [
      { chunk_id: 'a', text: 'Gift card Steam preco final com cupom GIFT3' },
      { chunk_id: 'b', text: 'Politica interna de seguranca de deals' },
      { chunk_id: 'c', text: 'RTX 4070 placa de video ofertas Loja C' },
    ];
    const idx = buildBm25Index(chunks);
    const hits = idx.score('menor preco RTX 4070');
    expect(hits[0].chunk_id).toBe('c');
    expect(tokenize('Placa de Vídeo').includes('placa')).toBe(true);
  });
});
