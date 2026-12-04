/**
 * Fase 4 — lightweight SLO smoke (retrieval latency; ask optional with keys).
 * Usage: npm run slo:smoke [-- --n 8] [--ask]
 */
import 'dotenv/config';
import { appConfig } from '../src/config.js';
import { hybridSearch, loadLocalChunks } from '../src/rag/search.js';
import { availableProviders } from '../src/llm/llm.js';
import { askPricePilot } from '../src/rag/rag.js';
import { flushTraces } from '../src/observability/index.js';

const QUERIES = [
  'menor preço RTX 4070 com cupom',
  'Logitech MX Master 3S',
  'gift card Steam',
  'Elden Ring PS5 vs PC',
  'Keychron teclado',
  'TV 55 4K Loja A',
  'cupom GPU ativo',
  'monitor 27 polegadas',
];

function parseArgs(argv) {
  const out = { n: 8, ask: false };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--n') out.n = Number(argv[++i]) || 8;
    else if (argv[i] === '--ask') out.ask = true;
  }
  return out;
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function main() {
  const args = parseArgs(process.argv);
  await loadLocalChunks();

  const searchMs = [];
  const n = Math.min(args.n, QUERIES.length);
  for (let i = 0; i < n; i += 1) {
    const t0 = Date.now();
    await hybridSearch(QUERIES[i], { limit: 5, rerank: true });
    searchMs.push(Date.now() - t0);
  }
  searchMs.sort((a, b) => a - b);
  const searchP95 = percentile(searchMs, 95);

  let ask = null;
  if (args.ask && availableProviders().length) {
    const samples = [];
    for (const q of QUERIES.slice(0, Math.min(3, n))) {
      const t0 = Date.now();
      await askPricePilot(q, { rewrite: false, limit: 3 });
      samples.push(Date.now() - t0);
    }
    samples.sort((a, b) => a - b);
    ask = {
      n: samples.length,
      p95_ms: percentile(samples, 95),
      gate_ms: appConfig.slo.askP95Ms,
      pass: percentile(samples, 95) <= appConfig.slo.askP95Ms,
    };
  }

  await flushTraces();

  const summary = {
    search: {
      n: searchMs.length,
      p95_ms: searchP95,
      gate_ms: appConfig.slo.searchP95Ms,
      pass: searchP95 <= appConfig.slo.searchP95Ms,
      samples_ms: searchMs,
    },
    ask,
    pass: searchP95 <= appConfig.slo.searchP95Ms && (ask ? ask.pass : true),
  };

  console.log(JSON.stringify(summary, null, 2));
  console.log(`\nslo:smoke → ${summary.pass ? 'PASS' : 'FAIL'}`);
  if (!summary.pass) process.exitCode = 2;
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
