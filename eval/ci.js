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
const GENERATED_CASES_PATH = path.join(__dirname, 'golden', 'cases.generated.json');

/**
 * Hand-written cases target the seed corpus, whose prices were valid in early
 * November 2026. They run "as of" that date so the validity filter keeps them
 * meaningful. Generated cases carry their own as_of.
 */
export const LEGACY_AS_OF = '2026-11-10';

/** Recall gate for the generated (harder, ~500 chunk) suite. */
export const GENERATED_RECALL_GATE = 0.7;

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

async function runRetrievalGate(cases, { k = 5, gate = RECALL_GATE } = {}) {
  const retrieval = cases.filter(
    (c) => (c.suite === 'retrieval' || !c.suite) && Array.isArray(c.relevant_ids) && c.relevant_ids.length,
  );
  const perQuery = [];
  let staleHits = 0;
  let withForbidden = 0;
  for (const item of retrieval) {
    const result = await hybridSearch(item.query, {
      limit: k,
      filters: item.filters || {},
      workspaceId: item.workspace_id,
      asOf: item.as_of || LEGACY_AS_OF,
      rerank: true,
    });
    const retrieved = (result.hits || []).map((h) => h.chunk_id);
    if (item.forbidden_ids?.length) {
      withForbidden += 1;
      if (retrieved.some((id) => item.forbidden_ids.includes(id))) staleHits += 1;
    }
    perQuery.push({
      id: item.id,
      recall: recallAtK(retrieved, item.relevant_ids, k),
      rr: reciprocalRank(retrieved, item.relevant_ids),
    });
  }
  const mean = meanRecall(perQuery);
  const mrr = perQuery.length ? perQuery.reduce((a, r) => a + r.rr, 0) / perQuery.length : 0;
  return {
    n: perQuery.length,
    mean,
    mrr,
    stale_hits: staleHits,
    stale_checked: withForbidden,
    pass: mean >= gate && staleHits === 0,
    gate,
    misses: perQuery.filter((r) => r.recall < 1).map((r) => r.id),
  };
}

function reciprocalRank(retrieved, relevant) {
  const idx = retrieved.findIndex((id) => relevant.includes(id));
  return idx === -1 ? 0 : 1 / (idx + 1);
}

/**
 * Cases that only assert what must NOT come back: expired / future coupons
 * (validity), another tenant's listings (tenant) and restricted notes for a
 * cs_rep after the ACL filter (acl). Any forbidden id in the top-K is a leak.
 */
async function runForbiddenGate(cases, { k = 5 } = {}) {
  const suites = ['validity', 'tenant', 'acl'];
  const rows = cases.filter((c) => suites.includes(c.suite));
  const leaks = [];
  const counts = Object.fromEntries(suites.map((s) => [s, 0]));
  for (const item of rows) {
    counts[item.suite] += 1;
    const result = await hybridSearch(item.query, {
      limit: k,
      workspaceId: item.workspace_id,
      asOf: item.as_of || LEGACY_AS_OF,
      rerank: true,
    });
    let hits = result.hits || [];
    if (item.suite === 'acl') hits = filterHitsForAudience(hits, { audience: item.audience || 'cs_rep' });
    const leaked = hits.map((h) => h.chunk_id).filter((id) => item.forbidden_ids.includes(id));
    if (leaked.length) leaks.push({ id: item.id, suite: item.suite, leaked });
  }
  return { n: rows.length, counts, leaks, pass: leaks.length === 0 };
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

async function loadGeneratedCases() {
  try {
    return JSON.parse(await fs.readFile(GENERATED_CASES_PATH, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

function summarizeRecall(r) {
  return {
    n: r.n,
    'recall@5': Number(r.mean.toFixed(4)),
    mrr: Number(r.mrr.toFixed(4)),
    stale_hits: r.stale_hits,
    gate: r.gate,
    pass: r.pass,
    misses: r.misses.length,
  };
}

async function main() {
  await ensureIndex();
  const cases = JSON.parse(await fs.readFile(CASES_PATH, 'utf8'));
  const buckets = validateDataset(cases);
  const generated = await loadGeneratedCases();

  const recall = await runRetrievalGate(cases);
  const recallGenerated = generated.length
    ? await runRetrievalGate(generated, { gate: GENERATED_RECALL_GATE })
    : null;
  const forbidden = await runForbiddenGate(generated);
  const safety = runSafetyFixtures(cases);
  const tools = runToolFixtures(cases);

  const pass = recall.pass
    && (recallGenerated ? recallGenerated.pass : true)
    && forbidden.pass
    && safety.pass
    && tools.pass;
  const summary = {
    n: cases.length + generated.length,
    buckets,
    recall: summarizeRecall(recall),
    recall_generated: recallGenerated ? summarizeRecall(recallGenerated) : 'skipped (run npm run corpus:gen)',
    leaks: {
      n: forbidden.n,
      checked: forbidden.counts,
      leaks: forbidden.leaks,
      pass: forbidden.pass,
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
