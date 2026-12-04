import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const tmpIndex = path.join(os.tmpdir(), `pricepilot-index-${process.pid}.json`);

vi.mock('../src/rag/corpus.js', () => ({ INDEX_PATH: tmpIndex }));

const chunk = (id, meta, text) => ({ chunk_id: `${id}::0`, doc_id: id, text, meta });

beforeAll(() => {
  delete process.env.DATABASE_URL;
  const chunks = [
    chunk('offer-nov', {
      workspace_id: 'ws_demo', doc_type: 'offer', effective_from: '2026-11-01', effective_to: '2026-11-30',
    }, 'Oferta RTX 4070 Loja A preço R$ 3999.00 novembro'),
    chunk('offer-dez', {
      workspace_id: 'ws_demo', doc_type: 'offer', effective_from: '2026-12-01', effective_to: '2026-12-31',
    }, 'Oferta RTX 4070 Loja A preço R$ 3799.00 dezembro'),
    chunk('offer-acme', {
      workspace_id: 'ws_acme', doc_type: 'offer', effective_from: '2026-12-01', effective_to: '2026-12-31',
    }, 'Oferta RTX 4070 Loja A preço R$ 2999.00 acme'),
    chunk('offer-orphan', {
      doc_type: 'offer', effective_from: '2026-12-01', effective_to: '2026-12-31',
    }, 'Oferta RTX 4070 Loja A preço R$ 1999.00 sem workspace'),
    chunk('spec', { workspace_id: 'ws_demo', doc_type: 'product', effective_to: '2026-01-01' },
      'Especificações RTX 4070 12GB'),
  ];
  fs.writeFileSync(tmpIndex, JSON.stringify({ chunks }));
});

async function ids(query, opts) {
  const { hybridSearch } = await import('../src/rag/search.js');
  const res = await hybridSearch(query, { limit: 10, rerank: false, ...opts });
  return res.hits.map((h) => h.doc_id);
}

describe('hybridSearch filters', () => {
  it('returns only offers valid on asOf', async () => {
    const hits = await ids('RTX 4070 Loja A preço', { asOf: '2026-12-04' });
    expect(hits).toContain('offer-dez');
    expect(hits).not.toContain('offer-nov');
  });

  it('keeps timeless docs regardless of dates', async () => {
    const hits = await ids('especificações RTX 4070', { asOf: '2026-12-04' });
    expect(hits).toContain('spec');
  });

  it('returns stale offers only when validity is explicitly disabled', async () => {
    const hits = await ids('RTX 4070 Loja A preço', { asOf: '2026-12-04', validity: false });
    expect(hits).toEqual(expect.arrayContaining(['offer-nov', 'offer-dez']));
  });

  it('never crosses tenants and fails closed on chunks without workspace_id', async () => {
    const demo = await ids('RTX 4070 Loja A preço', { asOf: '2026-12-04', workspaceId: 'ws_demo' });
    expect(demo).not.toContain('offer-acme');
    expect(demo).not.toContain('offer-orphan');
    const acme = await ids('RTX 4070 Loja A preço', { asOf: '2026-12-04', workspaceId: 'ws_acme' });
    expect(acme).toEqual(['offer-acme']);
  });
});
