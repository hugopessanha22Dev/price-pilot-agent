import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  withSpan,
  flushTraces,
  setTracingEnabled,
  assertWithinBudget,
  recordLlmCall,
  resetBudgetForTests,
  getBudgetSnapshot,
} from '../src/observability/index.js';
import { appendJsonl } from '../src/observability/jsonl.js';
import { chat, resetLlmClientsForTests } from '../src/llm/llm.js';

describe('observability tracer', () => {
  beforeEach(() => {
    setTracingEnabled(true);
  });

  it('withSpan returns value and flushTraces reports count', async () => {
    const value = await withSpan('test.ok', { unit: true }, () => 42);
    expect(value).toBe(42);
    const flushed = await flushTraces();
    expect(flushed.flushed).toBeGreaterThanOrEqual(1);
    expect(flushed.langfuse).toBe(false);
  });

  it('appendJsonl writes a line', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pp-jsonl-'));
    const file = await appendJsonl({ name: 'unit', status: 'ok' }, { dir });
    const raw = await fs.readFile(file, 'utf8');
    expect(raw).toContain('"name":"unit"');
    await fs.rm(dir, { recursive: true, force: true });
  });
});

describe('llm budget', () => {
  const prevMax = process.env.LLM_MAX_CALLS_PER_PROCESS;

  beforeEach(() => {
    resetBudgetForTests();
    resetLlmClientsForTests();
  });

  afterEach(() => {
    resetBudgetForTests();
    if (prevMax === undefined) delete process.env.LLM_MAX_CALLS_PER_PROCESS;
    else process.env.LLM_MAX_CALLS_PER_PROCESS = prevMax;
  });

  it('throws llm_budget_exceeded when max calls reached', () => {
    recordLlmCall('gemini');
    expect(getBudgetSnapshot().calls).toBe(1);
    expect(() => assertWithinBudget({ maxCalls: 1 })).toThrow(/llm_budget_exceeded/);
  });

  it('chat refuses when env budget already exhausted', async () => {
    process.env.LLM_MAX_CALLS_PER_PROCESS = '1';
    process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'dummy';
    recordLlmCall('gemini');
    await expect(
      chat({
        system: 'x',
        messages: [{ role: 'user', content: 'hi' }],
      }),
    ).rejects.toThrow(/llm_budget_exceeded/);
  });
});
