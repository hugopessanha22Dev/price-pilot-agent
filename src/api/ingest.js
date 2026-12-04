import 'dotenv/config';
import { buildChunkIndex, writeChunkIndex } from '../rag/corpus.js';
import { closePool, ensureSchema, getPool, upsertCorpus } from '../rag/db.js';
import { embeddingModel, localEmbeddings } from '../rag/embeddings.js';

async function embedChunks(chunks, { batchSize = 8 } = {}) {
  const out = [];
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const vectors = await localEmbeddings().embedDocuments(batch.map((c) => c.text));
    batch.forEach((chunk, idx) => out.push({ ...chunk, embedding: vectors[idx] }));
    console.log(`Embedded ${Math.min(i + batchSize, chunks.length)}/${chunks.length}`);
  }
  return out;
}

async function main() {
  const index = await buildChunkIndex();
  console.log(`Indexed ${index.docs.length} docs → ${index.chunks.length} chunks`);
  console.log(`Using FREE local embeddings: ${embeddingModel()}`);

  index.chunks = await embedChunks(index.chunks);

  const local = {
    docs: index.docs,
    chunks: index.chunks.map(({ embedding, ...rest }) => rest),
    generated_at: new Date().toISOString(),
    embeddings: {
      provider: 'local',
      model: embeddingModel(),
      count: index.chunks.length,
      status: 'ok',
    },
  };
  const out = await writeChunkIndex(local);
  console.log(`Local index: ${out}`);

  const pool = getPool();
  if (!pool) {
    console.log('DATABASE_URL not set — skipped Postgres upsert');
    return;
  }

  try {
    await ensureSchema(pool);
    await upsertCorpus(pool, index);
    console.log('Postgres upsert OK (local embeddings)');
  } catch (err) {
    // Local index already written — Postgres is optional for offline RAG.
    console.warn('Postgres upsert failed:', err.message || err);
  } finally {
    await closePool();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
