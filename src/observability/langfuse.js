/**
 * Optional Langfuse classic SDK exporter (no-op without keys).
 */
import { Langfuse } from 'langfuse';

let client;

export function langfuseEnabled() {
  return Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
}

function getClient() {
  if (!langfuseEnabled()) return null;
  if (!client) {
    client = new Langfuse({
      publicKey: process.env.LANGFUSE_PUBLIC_KEY,
      secretKey: process.env.LANGFUSE_SECRET_KEY,
      baseUrl: process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com',
    });
  }
  return client;
}

/**
 * @param {{ name: string, attrs?: object, status?: string, durationMs?: number, error?: string }} span
 */
export function exportSpanToLangfuse(span) {
  const lf = getClient();
  if (!lf) return null;

  const trace = lf.trace({
    name: span.name,
    metadata: span.attrs || {},
    tags: ['pricepilot', 'f4'],
  });

  if (span.attrs?.['gen_ai.system'] || span.name.includes('llm') || span.name.includes('chat')) {
    trace.generation({
      name: span.name,
      model: span.attrs?.['gen_ai.request.model'] || span.attrs?.model,
      metadata: {
        provider: span.attrs?.['llm.provider'] || span.attrs?.provider,
        status: span.status,
        durationMs: span.durationMs,
        error: span.error,
      },
      level: span.status === 'error' ? 'ERROR' : 'DEFAULT',
      statusMessage: span.error || undefined,
    });
  } else {
    trace.span({
      name: span.name,
      metadata: span.attrs || {},
      level: span.status === 'error' ? 'ERROR' : 'DEFAULT',
      statusMessage: span.error || undefined,
    });
  }

  return trace.id;
}

export async function flushLangfuse() {
  const lf = getClient();
  if (!lf) return;
  await lf.flushAsync();
}

/** @internal tests */
export function resetLangfuseClientForTests() {
  client = undefined;
}
