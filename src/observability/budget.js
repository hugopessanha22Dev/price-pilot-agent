/**
 * In-process LLM call / estimated cost budget (F4).
 */

/** Rough free-tier estimates USD per chat call (conservative). */
const EST_COST_USD = Object.freeze({
  gemini: 0.0002,
  groq: 0.0001,
  unknown: 0.0002,
});

let calls = 0;
let spentUsd = 0;

export function resetBudgetForTests() {
  calls = 0;
  spentUsd = 0;
}

export function getBudgetSnapshot() {
  return { calls, spentUsd };
}

/**
 * @param {{ maxCalls?: number, maxEstCostUsd?: number }} limits
 */
export function assertWithinBudget(limits = {}) {
  const maxCalls = limits.maxCalls ?? Infinity;
  const maxCost = limits.maxEstCostUsd ?? Infinity;
  if (calls >= maxCalls) {
    const err = new Error(`llm_budget_exceeded: max calls ${maxCalls}`);
    err.code = 'llm_budget_exceeded';
    throw err;
  }
  if (spentUsd >= maxCost) {
    const err = new Error(`llm_budget_exceeded: max est cost USD ${maxCost}`);
    err.code = 'llm_budget_exceeded';
    throw err;
  }
}

/**
 * @param {string} provider
 */
export function recordLlmCall(provider) {
  calls += 1;
  const key = String(provider || 'unknown').toLowerCase();
  spentUsd += EST_COST_USD[key] ?? EST_COST_USD.unknown;
  return getBudgetSnapshot();
}
