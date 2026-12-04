/**
 * Fase 1 — retrieval eval (Recall@K) over hybridSearch.
 * Usage: npm run eval -- [--k 5] [--no-rerank] [--profile v2|v3] [--write-metrics]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { hybridSearch, loadLocalChunks } from '../src/rag/search.js';
import { meanRecall, recallAtK, RECALL_GATE } from './metrics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GOLDEN_PATH = path.join(__dirname, 'golden', 'queries.json');
const METRICS_PATH = path.join(__dirname, '..', 'docs', 'metrics.md');

const PROFILE_ROW = {
  v1: { re: /\| v1 \| hybrid baseline \|[^|\n]*\|/, label: 'hybrid baseline' },
  v2: { re: /\| v2 \| rewrite \+ chunking \|[^|\n]*\|/, label: 'rewrite + chunking' },
  v3: { re: /\| v3 \| rerank \+ dynamic context \|[^|\n]*\|/, label: 'rerank + dynamic context' },
};

function parseArgs(argv) {
  const args = { k: 5, writeMetrics: false, rerank: true, profile: 'v3' };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--k') args.k = Number(argv[++i]) || 5;
    else if (a === '--write-metrics') args.writeMetrics = true;
    else if (a === '--no-rerank') args.rerank = false;
    else if (a === '--profile') args.profile = String(argv[++i] || 'v3');
  }
  if (!PROFILE_ROW[args.profile]) args.profile = 'v3';
  return args;
}

async function ensureIndex() {
  let chunks;
  try {
    chunks = await loadLocalChunks();
  } catch (err) {
    throw new Error(
      `Índice ausente ou ilegível em data/index/chunks.json (${err.message}). Rode npm run ingest.`,
    );
  }
  if (!chunks?.length) {
    throw new Error('Índice vazio (0 chunks). Rode npm run ingest antes do eval.');
  }
  return chunks;
}

async function writeMetricsRow(profile, recall5) {
  const row = PROFILE_ROW[profile];
  if (!row) {
    console.warn(`profile desconhecido: ${profile}`);
    return;
  }
  const raw = await fs.readFile(METRICS_PATH, 'utf8');
  const cell = recall5.toFixed(3);
  const updated = raw.replace(row.re, `| ${profile} | ${row.label} | ${cell} |`);
  if (updated === raw) {
    console.warn(`docs/metrics.md: linha ${profile} não encontrada para --write-metrics`);
    return;
  }
  await fs.writeFile(METRICS_PATH, updated, 'utf8');
  console.log(`Atualizou docs/metrics.md Recall@5 ${profile} = ${cell}`);
}

async function main() {
  const args = parseArgs(process.argv);
  await ensureIndex();

  const golden = JSON.parse(await fs.readFile(GOLDEN_PATH, 'utf8'));
  if (!Array.isArray(golden) || golden.length < 20) {
    throw new Error(`Golden set precisa de >= 20 casos (tem ${golden?.length ?? 0}).`);
  }

  const perQuery = [];
  for (const item of golden) {
    const result = await hybridSearch(item.query, {
      limit: args.k,
      filters: item.filters || {},
      rerank: args.rerank,
    });
    const retrieved = (result.hits || []).map((h) => h.chunk_id);
    const recall = recallAtK(retrieved, item.relevant_ids, args.k);
    perQuery.push({
      id: item.id,
      query: item.query,
      category: item.category,
      mode: result.mode,
      retrieved,
      relevant_ids: item.relevant_ids,
      recall,
    });
  }

  const mean = meanRecall(perQuery);
  const pass = mean >= RECALL_GATE;

  console.log(JSON.stringify({
    profile: args.profile,
    rerank: args.rerank,
    k: args.k,
    n: perQuery.length,
    [`recall@${args.k}`]: Number(mean.toFixed(4)),
    gate: RECALL_GATE,
    pass,
  }, null, 2));

  console.log(
    `\n[${args.profile}] Recall@${args.k} = ${mean.toFixed(4)}  gate ${RECALL_GATE}  → ${pass ? 'PASS' : 'FAIL'}`,
  );

  if (args.writeMetrics) {
    await writeMetricsRow(args.profile, mean);
  }

  if (!pass) process.exitCode = 2;
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
