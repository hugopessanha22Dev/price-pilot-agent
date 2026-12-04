/**
 * Thin OTel-shaped tracer: local JSONL + optional Langfuse.
 */
import { randomUUID } from 'node:crypto';
import { appendJsonl } from './jsonl.js';
import { exportSpanToLangfuse, flushLangfuse, langfuseEnabled } from './langfuse.js';

const pending = [];
let tracingEnabled = process.env.OBSERVABILITY_DISABLED !== '1';

export function setTracingEnabled(value) {
  tracingEnabled = Boolean(value);
}

function isTracingEnabled() {
  return tracingEnabled;
}

/**
 * @template T
 * @param {string} name
 * @param {object} [attrs]
 * @param {() => Promise<T>|T} fn
 * @returns {Promise<T>}
 */
export async function withSpan(name, attrs, fn) {
  if (typeof attrs === 'function') {
    fn = attrs;
    attrs = {};
  }
  if (!tracingEnabled) return fn();

  const id = randomUUID();
  const start = Date.now();
  let status = 'ok';
  let error;
  let result;
  try {
    result = await fn();
    return result;
  } catch (err) {
    status = 'error';
    error = err?.message || String(err);
    throw err;
  } finally {
    const durationMs = Date.now() - start;
    const event = {
      id,
      name,
      attrs: attrs || {},
      status,
      durationMs,
      error,
      langfuse: langfuseEnabled(),
    };
    pending.push(event);
    try {
      exportSpanToLangfuse(event);
    } catch {
      // never break the request path for exporter failures
    }
  }
}

export async function flushTraces() {
  const batch = pending.splice(0, pending.length);
  for (const event of batch) {
    try {
      await appendJsonl(event);
    } catch {
      // ignore disk errors in hot path flush
    }
  }
  try {
    await flushLangfuse();
  } catch {
    // ignore
  }
  return { flushed: batch.length, langfuse: langfuseEnabled() };
}

/** @internal */
export function drainPendingForTests() {
  return pending.splice(0, pending.length);
}
