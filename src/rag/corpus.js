import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { parseFrontmatter } from './frontmatter.js';
import { chunkMarkdown } from './chunk.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORPUS_DIR = path.join(__dirname, '..', '..', 'data', 'corpus');
export const INDEX_PATH = path.join(__dirname, '..', '..', 'data', 'index', 'chunks.json');

const DocMetaSchema = z.object({
  workspace_id: z.string().default('ws_demo'),
  doc_type: z.string().default('unknown'),
  category: z.string().default('general'),
  platform: z.string().default('na'),
  store: z.string().optional(),
  audience: z.string().default('cs_rep'),
  sensitivity: z.string().default('public_internal'),
  currency: z.string().optional(),
  effective_from: z.string().optional(),
  effective_to: z.string().optional(),
  updated_at: z.string().optional(),
  source_uri: z.string().optional(),
});

const GENERATED_DIR = path.join(CORPUS_DIR, 'generated');

async function listMarkdown(dir, prefix = '') {
  let entries;
  try {
    entries = await fs.readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  return entries.filter((f) => f.endsWith('.md')).sort().map((f) => `${prefix}${f}`);
}

/**
 * Hand-written seed docs (data/corpus/*.md) plus the synthetic corpus
 * (data/corpus/generated/*.md, produced by `npm run corpus:gen`).
 */
export async function loadCorpusDocuments() {
  const files = [
    ...(await listMarkdown(CORPUS_DIR)),
    ...(await listMarkdown(GENERATED_DIR, 'generated/')),
  ];
  const docs = [];

  for (const file of files) {
    const full = path.join(CORPUS_DIR, file);
    const raw = await fs.readFile(full, 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    const parsed = DocMetaSchema.parse({
      ...meta,
      source_uri: meta.source_uri || `file://data/corpus/${file}`,
    });

    docs.push({
      id: path.basename(file).replace(/\.md$/, ''),
      file,
      path: full,
      meta: parsed,
      body,
    });
  }

  return docs;
}

export async function buildChunkIndex() {
  const docs = await loadCorpusDocuments();
  const chunks = [];

  for (const doc of docs) {
    const parts = chunkMarkdown(doc.body);
    parts.forEach((text, i) => {
      chunks.push({
        chunk_id: `${doc.id}::${i}`,
        doc_id: doc.id,
        file: doc.file,
        ord: i,
        text,
        meta: doc.meta,
      });
    });
  }

  return { docs, chunks, generated_at: new Date().toISOString() };
}

export async function writeChunkIndex(index) {
  await fs.mkdir(path.dirname(INDEX_PATH), { recursive: true });
  await fs.writeFile(INDEX_PATH, JSON.stringify(index, null, 2), 'utf8');
  return INDEX_PATH;
}
