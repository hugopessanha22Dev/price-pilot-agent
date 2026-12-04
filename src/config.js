/**
 * Single source of truth for runtime configuration (DRY).
 * Secrets are read from env at call time (CC-SEC-03) so tests/reloads see updates.
 */
import 'dotenv/config';

const DEFAULT_EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';
const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';
const DEFAULT_ANTHROPIC_MODEL = 'claude-3-5-haiku-latest';

function readPositiveInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

/** Non-secret defaults that rarely change mid-process. */
export const appConfig = Object.freeze({
  port: readPositiveInt(process.env.PORT, 3000),
  corsOrigin: process.env.CORS_ORIGIN || '*',

  embedding: Object.freeze({
    model: process.env.EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL,
    dims: 384,
  }),

  rerank: Object.freeze({
    // none | cosine (legacy bi-encoder) | cross (cross-encoder)
    mode: process.env.RERANK_MODE || 'cross',
    // ms-marco matched bge on quality and was ~6x faster (docs/metrics.md, ablação semana 2).
    model: process.env.RERANK_MODEL || 'Xenova/ms-marco-MiniLM-L-6-v2',
    // Fused candidates sent to the reranker.
    candidates: readPositiveInt(process.env.RERANK_CANDIDATES, 20),
  }),

  retrieval: Object.freeze({
    // bm25 (in memory) | pg (Postgres full-text). Postgres ts_rank_cd has no IDF and
    // lost to BM25 in the ablation, so BM25 stays the default lexical retriever.
    lexical: process.env.LEXICAL_RETRIEVER || 'bm25',
  }),

  limits: Object.freeze({
    maxQuestionChars: 2_000,
    maxBodyBytes: 32 * 1024,
    maxSearchLimit: 20,
    maxContextChars: readPositiveInt(process.env.MAX_CONTEXT_CHARS, 6_000),
    maxFilterValueLength: 64,
  }),

  llmDefaults: Object.freeze({
    geminiModel: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    groqModel: process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
    openaiModel: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
    anthropicModel: process.env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL,
    timeoutMs: readPositiveInt(process.env.LLM_TIMEOUT_MS, 20_000),
  }),

  agent: Object.freeze({
    discountApprovalThresholdPct: readPositiveInt(
      process.env.DISCOUNT_APPROVAL_THRESHOLD_PCT,
      10,
    ),
    toolTimeoutMs: readPositiveInt(process.env.AGENT_TOOL_TIMEOUT_MS, 15_000),
  }),

  slo: Object.freeze({
    searchP95Ms: readPositiveInt(process.env.SLO_SEARCH_P95_MS, 3_000),
    askP95Ms: readPositiveInt(process.env.SLO_ASK_P95_MS, 8_000),
  }),
});

function liveBudget() {
  const maxCallsRaw = Number(process.env.LLM_MAX_CALLS_PER_PROCESS);
  const maxCostRaw = Number(process.env.LLM_MAX_EST_COST_USD);
  return {
    maxCalls: Number.isFinite(maxCallsRaw) && maxCallsRaw > 0 ? Math.floor(maxCallsRaw) : Infinity,
    maxEstCostUsd: Number.isFinite(maxCostRaw) && maxCostRaw > 0 ? maxCostRaw : Infinity,
  };
}

/** Live LLM settings (keys + provider preference + budget). */
export function llmConfig() {
  const budget = liveBudget();
  return {
    provider: String(process.env.LLM_PROVIDER || 'auto').toLowerCase(),
    geminiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
    groqKey: process.env.GROQ_API_KEY || '',
    openaiKey: process.env.OPENAI_API_KEY || '',
    anthropicKey: process.env.ANTHROPIC_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || appConfig.llmDefaults.geminiModel,
    groqModel: process.env.GROQ_MODEL || appConfig.llmDefaults.groqModel,
    openaiModel: process.env.OPENAI_MODEL || appConfig.llmDefaults.openaiModel,
    anthropicModel: process.env.ANTHROPIC_MODEL || appConfig.llmDefaults.anthropicModel,
    timeoutMs: readPositiveInt(process.env.LLM_TIMEOUT_MS, appConfig.llmDefaults.timeoutMs),
    maxCalls: budget.maxCalls,
    maxEstCostUsd: budget.maxEstCostUsd,
  };
}

/** Which integrations have a key. Values are booleans, never the secret. */
export function keyStatus() {
  const cfg = llmConfig();
  return {
    gemini: Boolean(cfg.geminiKey),
    groq: Boolean(cfg.groqKey),
    openai: Boolean(cfg.openaiKey),
    anthropic: Boolean(cfg.anthropicKey),
    langfuse: Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY),
    langsmith: Boolean(process.env.LANGSMITH_API_KEY || process.env.LANGCHAIN_API_KEY),
    database: Boolean(process.env.DATABASE_URL),
  };
}
