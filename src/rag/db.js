import pg from 'pg';
import 'dotenv/config';
import { EMBEDDING_DIMS } from './embeddings.js';

const { Pool } = pg;

/** Shared pool — callers MUST NOT call pool.end() on the returned instance. */
let sharedPool = null;

export function getPool() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!sharedPool) {
    sharedPool = new Pool({ connectionString: url, max: 4 });
  }
  return sharedPool;
}

export async function closePool() {
  if (!sharedPool) return;
  await sharedPool.end();
  sharedPool = null;
}

export async function ensureSchema(pool) {
  await pool.query('CREATE EXTENSION IF NOT EXISTS vector;');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS documents (
      doc_id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      body TEXT NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS chunks (
      chunk_id TEXT PRIMARY KEY,
      doc_id TEXT NOT NULL REFERENCES documents(doc_id) ON DELETE CASCADE,
      ord INT NOT NULL,
      content TEXT NOT NULL,
      meta JSONB NOT NULL DEFAULT '{}'::jsonb,
      embedding vector(${EMBEDDING_DIMS}),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Migrate old 1536-dim column from OpenAI experiments, if present
  const { rows } = await pool.query(`
    SELECT format_type(a.atttypid, a.atttypmod) AS typ
    FROM pg_attribute a
    JOIN pg_class c ON a.attrelid = c.oid
    JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE c.relname = 'chunks' AND a.attname = 'embedding' AND NOT a.attisdropped
  `);
  if (rows[0] && !rows[0].typ.includes(String(EMBEDDING_DIMS))) {
    console.log(`Migrating embedding column ${rows[0].typ} → vector(${EMBEDDING_DIMS})`);
    await pool.query('ALTER TABLE chunks DROP COLUMN embedding');
    await pool.query(`ALTER TABLE chunks ADD COLUMN embedding vector(${EMBEDDING_DIMS})`);
  }

  await pool.query(`
    CREATE INDEX IF NOT EXISTS chunks_workspace_idx
      ON chunks ((meta->>'workspace_id'));
  `);

  // Lexical retrieval in Postgres (replaces the in-memory BM25 when DATABASE_URL is set).
  await pool.query(`
    ALTER TABLE chunks ADD COLUMN IF NOT EXISTS tsv tsvector
      GENERATED ALWAYS AS (to_tsvector('portuguese', content)) STORED;
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS chunks_tsv_idx ON chunks USING GIN (tsv);');
}

export async function upsertCorpus(pool, { docs, chunks }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const doc of docs) {
      await client.query(
        `INSERT INTO documents (doc_id, file_name, workspace_id, meta, body)
         VALUES ($1, $2, $3, $4::jsonb, $5)
         ON CONFLICT (doc_id) DO UPDATE SET
           file_name = EXCLUDED.file_name,
           workspace_id = EXCLUDED.workspace_id,
           meta = EXCLUDED.meta,
           body = EXCLUDED.body,
           updated_at = NOW()`,
        [doc.id, doc.file, doc.meta.workspace_id, JSON.stringify(doc.meta), doc.body],
      );
    }

    for (const chunk of chunks) {
      const embedding = Array.isArray(chunk.embedding) ? JSON.stringify(chunk.embedding) : null;
      await client.query(
        `INSERT INTO chunks (chunk_id, doc_id, ord, content, meta, embedding)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::vector)
         ON CONFLICT (chunk_id) DO UPDATE SET
           content = EXCLUDED.content,
           meta = EXCLUDED.meta,
           ord = EXCLUDED.ord,
           embedding = COALESCE(EXCLUDED.embedding, chunks.embedding),
           updated_at = NOW()`,
        [chunk.chunk_id, chunk.doc_id, chunk.ord, chunk.text, JSON.stringify(chunk.meta), embedding],
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
