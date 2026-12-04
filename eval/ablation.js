/**
 * Retrieval ablation: same queries, different pipeline stages.
 * Usage: npm run eval:ablation [-- --out docs/ablation.md] [--only bm25,fts]
 *
 * Needs `npm run ingest` first. Configs that need Postgres are skipped when
 * DATABASE_URL is unset; configs whose model cannot load are reported, not hidden.
 * Free local models only (Transformers.js / ONNX), no API keys.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { hybridSearch } from '../src/rag/search.js';
import { getPool, closePool } from '../src/rag/db.js';
import { LEGACY_AS_OF } from './constants.js';
import {
  meanRecall,
  ndcgAtK,
  percentile,
  recallAtK,
  reciprocalRank,
} from './metrics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const K = 5;

const MS_MARCO = 'Xenova/ms-marco-MiniLM-L-6-v2';
const BGE = 'Xenova/bge-reranker-base';

export const CONFIGS = [
  { id: 'bm25', label: 'BM25 (memória)', opts: { lexical: 'bm25', vector: false, rerank: 'none' } },
  { id: 'bm25+cosine', label: 'BM25 + rerank cosseno (v1)', opts: { lexical: 'bm25', vector: false, rerank: 'cosine' } },
  { id: 'bm25+msmarco', label: 'BM25 + cross ms-marco', opts: { lexical: 'bm25', vector: false, rerank: 'cross', rerankModel: MS_MARCO } },
  { id: 'bm25+bge', label: 'BM25 + cross bge', opts: { lexical: 'bm25', vector: false, rerank: 'cross', rerankModel: BGE } },
  { id: 'fts', label: 'Postgres FTS', pg: true, opts: { lexical: 'pg', vector: false, rerank: 'none' } },
  { id: 'vector', label: 'pgvector (MiniLM)', pg: true, opts: { lexical: 'none', vector: true, rerank: 'none' } },
  { id: 'fts+vector', label: 'Híbrido FTS + vetor (RRF)', pg: true, opts: { lexical: 'pg', vector: true, rerank: 'none' } },
  { id: 'bm25+vector', label: 'Híbrido BM25 + vetor (RRF)', pg: true, opts: { lexical: 'bm25', vector: true, rerank: 'none' } },
  { id: 'bm25+vector+msmarco', label: 'Híbrido BM25 + vetor + cross ms-marco (padrão)', pg: true, opts: { lexical: 'bm25', vector: true, rerank: 'cross', rerankModel: MS_MARCO } },
  { id: 'fts+vector+cosine', label: 'Híbrido + rerank cosseno', pg: true, opts: { lexical: 'pg', vector: true, rerank: 'cosine' } },
  { id: 'fts+vector+msmarco', label: 'Híbrido + cross ms-marco', pg: true, opts: { lexical: 'pg', vector: true, rerank: 'cross', rerankModel: MS_MARCO } },
  { id: 'fts+vector+bge', label: 'Híbrido + cross bge', pg: true, opts: { lexical: 'pg', vector: true, rerank: 'cross', rerankModel: BGE } },
];

async function loadCases() {
  const legacy = JSON.parse(await fs.readFile(path.join(__dirname, 'golden', 'cases.json'), 'utf8'))
    .filter((c) => (c.suite === 'retrieval' || !c.suite) && c.relevant_ids?.length)
    .map((c) => ({ ...c, set: 'legado', as_of: c.as_of || LEGACY_AS_OF }));
  let generated = [];
  try {
    generated = JSON.parse(await fs.readFile(path.join(__dirname, 'golden', 'cases.generated.json'), 'utf8'))
      .filter((c) => c.suite === 'retrieval' && c.relevant_ids?.length)
      .map((c) => ({ ...c, set: 'gerado' }));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return [...legacy, ...generated];
}

async function runConfig(config, cases) {
  const bySet = {};
  const latencies = [];
  const errors = new Map();
  let modeSeen = '';
  for (const c of cases) {
    const t0 = Date.now();
    const res = await hybridSearch(c.query, {
      limit: K,
      filters: c.filters || {},
      workspaceId: c.workspace_id,
      asOf: c.as_of,
      ...config.opts,
    });
    latencies.push(Date.now() - t0);
    modeSeen = res.mode;
    for (const e of res.errors || []) errors.set(e.stage, e.message);
    const ids = res.hits.map((h) => h.chunk_id);
    const row = bySet[c.set] || (bySet[c.set] = []);
    row.push({
      recall: recallAtK(ids, c.relevant_ids, K),
      rr: reciprocalRank(ids, c.relevant_ids),
      ndcg: ndcgAtK(ids, c.relevant_ids, K),
    });
  }
  const summarize = (rows = []) => ({
    n: rows.length,
    recall: meanRecall(rows),
    mrr: rows.reduce((a, r) => a + r.rr, 0) / (rows.length || 1),
    ndcg: rows.reduce((a, r) => a + r.ndcg, 0) / (rows.length || 1),
  });
  return {
    id: config.id,
    label: config.label,
    mode: modeSeen,
    legado: summarize(bySet.legado),
    gerado: summarize(bySet.gerado),
    p50_ms: percentile(latencies, 50),
    p95_ms: percentile(latencies, 95),
    errors: Object.fromEntries(errors),
  };
}

const f = (x) => x.toFixed(3);

export function toMarkdown(results, { skipped = [] } = {}) {
  const lines = [
    `# Ablação de retrieval (K=${K})`,
    '',
    `Gerado por \`npm run eval:ablation\` em ${new Date().toISOString().slice(0, 10)}. Modelos gratuitos e locais (Transformers.js).`,
    'Legado = 48 casos escritos à mão (as_of 2026-11-10). Gerado = 70 casos do corpus v2 (as_of 2026-12-04).',
    '',
    '| Config | Modo efetivo | Legado R@5 | Legado MRR | Legado nDCG@5 | Gerado R@5 | Gerado MRR | Gerado nDCG@5 | p50 ms | p95 ms |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of results) {
    lines.push(`| ${r.label} | \`${r.mode}\` | ${f(r.legado.recall)} | ${f(r.legado.mrr)} | ${f(r.legado.ndcg)} | ${f(r.gerado.recall)} | ${f(r.gerado.mrr)} | ${f(r.gerado.ndcg)} | ${r.p50_ms} | ${r.p95_ms} |`);
  }
  const withErrors = results.filter((r) => Object.keys(r.errors).length);
  if (withErrors.length) {
    lines.push('', '**Estágios que falharam (o modo efetivo mostra o que de fato rodou):**');
    for (const r of withErrors) lines.push(`- ${r.label}: ${JSON.stringify(r.errors)}`);
  }
  if (skipped.length) lines.push('', `Puladas (sem DATABASE_URL): ${skipped.join(', ')}`);
  return `${lines.join('\n')}\n`;
}

async function main() {
  const outIdx = process.argv.indexOf('--out');
  const out = outIdx > -1 ? process.argv[outIdx + 1] : null;
  const onlyIdx = process.argv.indexOf('--only');
  const only = onlyIdx > -1 ? new Set(process.argv[onlyIdx + 1].split(',')) : null;

  const cases = await loadCases();
  const hasPg = Boolean(getPool());
  const results = [];
  const skipped = [];
  for (const config of CONFIGS) {
    if (only && !only.has(config.id)) continue;
    if (config.pg && !hasPg) {
      skipped.push(config.id);
      continue;
    }
    console.error(`→ ${config.id}`);
    results.push(await runConfig(config, cases));
  }
  const md = toMarkdown(results, { skipped });
  console.log(md);
  if (out) await fs.writeFile(out, md, 'utf8');
  await closePool();
}

const isDirect = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/eval/ablation.js');
if (isDirect) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
