import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseFrontmatter } from '../src/rag/frontmatter.js';
import { chunkMarkdown } from '../src/rag/chunk.js';
import { loadCorpusDocuments, buildChunkIndex } from '../src/rag/corpus.js';

describe('PricePilot Fase 0 / F1-1 foundation', () => {
  it('has >= 10 corpus seeds', () => {
    const dir = path.join(process.cwd(), 'data', 'corpus');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it('parses frontmatter', () => {
    const raw = `---\nworkspace_id: ws_demo\ndoc_type: price_list\n---\n\n# Title\n\nbody`;
    const { meta, body } = parseFrontmatter(raw);
    expect(meta.workspace_id).toBe('ws_demo');
    expect(meta.doc_type).toBe('price_list');
    expect(body).toContain('# Title');
  });

  it('chunks markdown', () => {
    const chunks = chunkMarkdown('# A\n\npara1\n\n# B\n\npara2');
    expect(chunks.length).toBeGreaterThanOrEqual(2);
  });

  it('loads corpus with metadata', async () => {
    const docs = await loadCorpusDocuments();
    expect(docs.length).toBeGreaterThanOrEqual(10);
    expect(docs[0].meta.workspace_id).toBeTruthy();
  });

  it('builds chunk index', async () => {
    const index = await buildChunkIndex();
    expect(index.chunks.length).toBeGreaterThan(docsSafe(index));
    expect(index.chunks[0].chunk_id).toContain('::');
  });
});

function docsSafe(index) {
  return Math.max(1, index.docs.length - 1);
}
