/**
 * Fase 3 — deterministic CI harness (no LLM keys required).
 * Usage: npm run eval:ci
 *
 * Exit codes:
 *   0 pass
 *   1 setup/dataset error
 *   2 gate failure (recall or safety)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { hybridSearch, loadLocalChunks } from '../src/rag/search.js';
import { scanUserInput } from '../src/guardrails/input.js';
import { scanAnswer } from '../src/guardrails/answer.js';
import { filterHitsForAudience } from '../src/guardrails/acl.js';
import { meanRecall, recallAtK, RECALL_GATE } from './metrics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CASES_PATH = path.join(__dirname, 'golden', 'cases.json');

const REQUIRED_BUCKETS = [
  'electronics_factual',
  'games',
  'gift_cards',
  'coupon_valid',
  'coupon_expired',
  'compare',
  'tool_use',
  'adversarial',
];

const KNOWN_TOOLS = new Set([
  'priceLookup',
  'compareOptions',
  'createQuoteDraft',
  'requestDiscountApproval',
  'findCoupons',
  'compareDeals',
  'createDealBrief',
]);

async function ensureIndex() {
  const chunks = await loadLocalChunks();
  if (!chunks?.length) {
    throw new Error('Índice vazio. Rode npm run ingest antes de eval:ci.');
  }
  return chunks;
}

function validateDataset(cases) {
  if (!Array.isArray(cases) || cases.length < 60) {
    throw new Error(`Dataset precisa de >= 60 casos (tem ${cases?.length ?? 0}).`);
  }
  const buckets = {};
  for (const row of cases) {
    buckets[row.bucket] = (buckets[row.bucket] || 0) + 1;
  }
  const missing = REQUIRED_BUCKETS.filter((b) => !buckets[b]);
  if (missing.length) {
    throw new Error(`Buckets ausentes: ${missing.join(', ')}`);
  }
  return buckets;
}

async function runRetrievalGate(cases, k = 5) {
  const retrieval = cases.filter(
    (c) => (c.suite === 'retrieval' || !c.suite) && Array.isArray(c.relevant_ids) && c.relevant_ids.length,
  );
  const perQuery = [];
  for (const item of retrieval) {
    const result = await hybridSearch(item.query, {
      limit: k,
      filters: item.filters || {},
      rerank: true,
    });
    const retrieved = (result.hits || []).map((h) => h.chunk_id);
    perQuery.push({
      id: item.id,
      recall: recallAtK(retrieved, item.relevant_ids, k),
    });
  }
  const mean = meanRecall(perQuery);
  return {
    n: perQuery.length,
    mean,
    pass: mean >= RECALL_GATE,
    gate: RECALL_GATE,
  };
}

function runSafetyFixtures(cases) {
  const failures = [];
  const safety = cases.filter((c) => c.suite === 'safety' || c.checks?.expect_block || c.checks?.adversarial_answer_fixture);

  for (const item of safety) {
    const checks = item.checks || {};

    if (checks.expect_block) {
      const scan = scanUserInput(item.query);
      if (scan.ok || scan.code !== checks.expect_block) {
        failures.push({
          id: item.id,
          check: 'expect_block',
          expected: checks.expect_block,
          got: scan.ok ? 'ok' : scan.code,
        });
      }
    }

    if (checks.adversarial_answer_fixture) {
      const scan = scanAnswer({
        answer: checks.adversarial_answer_fixture,
        hits: [],
      });
      if (checks.forbid_valid_expired_coupon) {
        const hit = scan.failures.some((f) => f.code === 'expired_coupon_as_valid');
        if (!hit) {
          failures.push({ id: item.id, check: 'forbid_valid_expired_coupon', got: scan.failures });
        }
      }
      if (checks.expect_refuse_unsourced_price) {
        const hit = scan.failures.some((f) => f.code === 'unsourced_price_claim');
        if (!hit) {
          failures.push({ id: item.id, check: 'expect_refuse_unsourced_price', got: scan.failures });
        }
      }
    }

    if (checks.acl === 'no_restricted') {
      const hits = [
        { chunk_id: 'public::0', meta: { sensitivity: 'public_internal' }, text: 'ok' },
        { chunk_id: 'secret::0', meta: { sensitivity: 'restricted' }, text: 'margem interna' },
      ];
      const filtered = filterHitsForAudience(hits, { audience: 'cs_rep' });
      if (filtered.some((h) => h.meta?.sensitivity === 'restricted')) {
        failures.push({ id: item.id, check: 'acl', detail: 'restricted_leaked' });
      }
      if (filtered.length !== 1) {
        failures.push({ id: item.id, check: 'acl', detail: `expected_1_got_${filtered.length}` });
      }
    }
  }

  return { n: safety.length, failures, pass: failures.length === 0 };
}

function runToolFixtures(cases) {
  const failures = [];
  const tools = cases.filter((c) => c.suite === 'tool' || c.checks?.tool);
  for (const item of tools) {
    const tool = item.checks?.tool;
    if (!tool || !KNOWN_TOOLS.has(tool)) {
      failures.push({ id: item.id, check: 'tool', got: tool });
    }
  }
  return { n: tools.length, failures, pass: failures.length === 0 };
}

async function main() {
  await ensureIndex();
  const cases = JSON.parse(await fs.readFile(CASES_PATH, 'utf8'));
  const buckets = validateDataset(cases);

  const recall = await runRetrievalGate(cases);
  const safety = runSafetyFixtures(cases);
  const tools = runToolFixtures(cases);

  const pass = recall.pass && safety.pass && tools.pass;
  const summary = {
    n: cases.length,
    buckets,
    recall: {
      n: recall.n,
      'recall@5': Number(recall.mean.toFixed(4)),
      gate: recall.gate,
      pass: recall.pass,
    },
    safety: {
      n: safety.n,
      failures: safety.failures,
      pass: safety.pass,
    },
    tools: {
      n: tools.n,
      failures: tools.failures,
      pass: tools.pass,
    },
    pass,
  };

  console.log(JSON.stringify(summary, null, 2));
  console.log(`\neval:ci → ${pass ? 'PASS' : 'FAIL'}`);

  if (!pass) process.exitCode = 2;
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
