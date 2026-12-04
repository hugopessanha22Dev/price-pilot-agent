/**
 * Chat router over LangChain models.
 * Auto order: Gemini, Groq, OpenAI, Anthropic — each one only if its key exists.
 */
import { AIMessage, HumanMessage, SystemMessage } from '@langchain/core/messages';
import { llmConfig } from '../config.js';
import {
  assertWithinBudget,
  recordLlmCall,
  withSpan,
} from '../observability/index.js';
import {
  PROVIDER_ORDER,
  getChatModel,
  providerModelName,
  resetChatModelsForTests,
} from './models.js';

export { llmConfig };

export function availableProviders() {
  const cfg = llmConfig();
  const present = {
    gemini: cfg.geminiKey,
    groq: cfg.groqKey,
    openai: cfg.openaiKey,
    anthropic: cfg.anthropicKey,
  };
  return PROVIDER_ORDER.filter((name) => present[name]);
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function toLcMessages(system, messages) {
  const out = [];
  if (system) out.push(new SystemMessage(system));
  for (const msg of messages) {
    if (msg.role === 'assistant') out.push(new AIMessage(String(msg.content ?? '')));
    else out.push(new HumanMessage(String(msg.content ?? '')));
  }
  return out;
}

function messageText(message) {
  if (!message) return '';
  if (typeof message.text === 'string' && message.text) return message.text;
  const { content } = message;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
  }
  return '';
}

function resolveProviderOrder(forced) {
  if (PROVIDER_ORDER.includes(forced)) return [forced];
  return [...PROVIDER_ORDER];
}

function missingKeyError() {
  return new Error(
    'Nenhuma key de chat configurada. Defina GEMINI_API_KEY, GROQ_API_KEY, OPENAI_API_KEY e/ou ANTHROPIC_API_KEY no .env (ver docs/API_KEYS.md)',
  );
}

/**
 * @param {object} opts
 * @param {string} [opts.system]
 * @param {{role:'user'|'assistant', content:string}[]} opts.messages
 * @param {'gemini'|'groq'|'openai'|'anthropic'|'auto'} [opts.provider]
 * @param {boolean} [opts.allowFallback=true]
 */
export async function chat({ system, messages, provider, allowFallback = true } = {}) {
  if (!messages?.length) throw new Error('messages is required');

  const cfg = llmConfig();
  assertWithinBudget({ maxCalls: cfg.maxCalls, maxEstCostUsd: cfg.maxEstCostUsd });

  const available = new Set(availableProviders());
  if (!available.size) throw missingKeyError();

  const forced = provider || cfg.provider;
  const lcMessages = toLcMessages(system, messages);
  const errors = [];

  return withSpan('llm.chat', { 'llm.provider.preferred': forced }, async () => {
    for (const name of resolveProviderOrder(forced)) {
      if (!available.has(name)) continue;
      try {
        const model = getChatModel(name);
        const response = await withTimeout(model.invoke(lcMessages), cfg.timeoutMs, name);
        const out = {
          provider: name,
          model: providerModelName(name),
          text: messageText(response),
        };
        recordLlmCall(out.provider);
        return out;
      } catch (err) {
        errors.push(`${name}: ${err.message}`);
        if (!allowFallback) throw err;
      }
    }

    throw new Error(
      `Falha ao chamar LLM. ${errors.join(' | ') || 'Nenhum provider disponível.'}`,
    );
  });
}

/**
 * Structured output via LangChain withStructuredOutput, same provider fallback as chat().
 */
export async function chatStructured({ schema, system, messages, provider, allowFallback = true } = {}) {
  if (!schema) throw new Error('schema is required');
  if (!messages?.length) throw new Error('messages is required');

  const cfg = llmConfig();
  assertWithinBudget({ maxCalls: cfg.maxCalls, maxEstCostUsd: cfg.maxEstCostUsd });

  const available = new Set(availableProviders());
  if (!available.size) throw missingKeyError();

  const forced = provider || cfg.provider;
  const lcMessages = toLcMessages(system, messages);
  const errors = [];

  return withSpan('llm.chatStructured', { 'llm.provider.preferred': forced }, async () => {
    for (const name of resolveProviderOrder(forced)) {
      if (!available.has(name)) continue;
      try {
        const model = getChatModel(name).withStructuredOutput(schema);
        const data = await withTimeout(model.invoke(lcMessages), cfg.timeoutMs, name);
        recordLlmCall(name);
        return { provider: name, model: providerModelName(name), data };
      } catch (err) {
        errors.push(`${name}: ${err.message}`);
        if (!allowFallback) throw err;
      }
    }

    throw new Error(
      `Falha no structured output. ${errors.join(' | ') || 'Nenhum provider disponível.'}`,
    );
  });
}

async function complete(prompt, opts = {}) {
  return chat({
    system: opts.system,
    messages: [{ role: 'user', content: prompt }],
    provider: opts.provider,
    allowFallback: opts.allowFallback,
  });
}

export function resetLlmClientsForTests() {
  resetChatModelsForTests();
}
