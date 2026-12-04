import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { keyStatus } from '../src/config.js';
import { availableProviders, llmConfig, resetLlmClientsForTests } from '../src/llm/llm.js';
import { getChatModel } from '../src/llm/models.js';

const ORIGINAL = { ...process.env };

describe('LLM free-tier config', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL };
  });

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    process.env.LLM_PROVIDER = 'auto';
    resetLlmClientsForTests();
  });

  it('reports no providers without keys', () => {
    expect(availableProviders()).toEqual([]);
  });

  it('detects gemini and groq keys', () => {
    process.env.GEMINI_API_KEY = 'x';
    process.env.GROQ_API_KEY = 'y';
    expect(availableProviders()).toEqual(['gemini', 'groq']);
    expect(llmConfig().geminiModel).toContain('gemini');
    expect(llmConfig().groqModel.length).toBeGreaterThan(0);
  });

  it('registers every chat provider that has a key', () => {
    process.env.GEMINI_API_KEY = 'x';
    process.env.GROQ_API_KEY = 'y';
    process.env.OPENAI_API_KEY = 'z';
    process.env.ANTHROPIC_API_KEY = 'w';
    expect(availableProviders()).toEqual(['gemini', 'groq', 'openai', 'anthropic']);
    const status = keyStatus();
    expect(status.gemini).toBe(true);
    expect(status.openai).toBe(true);
    expect(status.anthropic).toBe(true);
    expect(JSON.stringify(status)).not.toContain('sk-');
  });

  it('builds a LangChain chat model without calling the network', () => {
    process.env.GEMINI_API_KEY = 'test-key';
    const model = getChatModel('gemini');
    expect(model.constructor.name).toContain('ChatGoogle');
  });
});
