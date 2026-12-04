/**
 * LangChain chat models. A provider is built only when its API key is set.
 */
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { ChatGroq } from '@langchain/groq';
import { ChatOpenAI } from '@langchain/openai';
import { llmConfig } from '../config.js';

export const PROVIDER_ORDER = Object.freeze(['gemini', 'groq', 'openai', 'anthropic']);

const cache = new Map();

const SPECS = {
  gemini: {
    key: (cfg) => cfg.geminiKey,
    model: (cfg) => cfg.geminiModel,
    build: (model, apiKey) => new ChatGoogleGenerativeAI({
      model,
      apiKey,
      temperature: 0.2,
      maxRetries: 0,
    }),
  },
  groq: {
    key: (cfg) => cfg.groqKey,
    model: (cfg) => cfg.groqModel,
    build: (model, apiKey) => new ChatGroq({
      model,
      apiKey,
      temperature: 0.2,
      maxRetries: 0,
    }),
  },
  openai: {
    key: (cfg) => cfg.openaiKey,
    model: (cfg) => cfg.openaiModel,
    build: (model, apiKey) => new ChatOpenAI({
      model,
      apiKey,
      temperature: 0.2,
      maxRetries: 0,
    }),
  },
  anthropic: {
    key: (cfg) => cfg.anthropicKey,
    model: (cfg) => cfg.anthropicModel,
    build: (model, apiKey) => new ChatAnthropic({
      model,
      apiKey,
      temperature: 0.2,
      maxRetries: 0,
    }),
  },
};

export function providerModelName(name) {
  const spec = SPECS[name];
  if (!spec) return name;
  return spec.model(llmConfig());
}

export function getChatModel(name) {
  const spec = SPECS[name];
  if (!spec) throw new Error(`provider desconhecido: ${name}`);
  const cfg = llmConfig();
  const apiKey = spec.key(cfg);
  if (!apiKey) throw new Error(`key ausente para ${name}`);
  const model = spec.model(cfg);
  const cacheKey = `${name}:${model}:${apiKey}`;
  if (!cache.has(cacheKey)) {
    cache.set(cacheKey, spec.build(model, apiKey));
  }
  return cache.get(cacheKey);
}

export function resetChatModelsForTests() {
  cache.clear();
}
