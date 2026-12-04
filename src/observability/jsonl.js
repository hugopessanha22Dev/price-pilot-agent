/**
 * Local JSONL span sink (always on when tracing enabled).
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_DIR = path.resolve(process.cwd(), 'data', 'traces');

function dayFile(dir = DEFAULT_DIR) {
  const day = new Date().toISOString().slice(0, 10);
  return path.join(dir, `${day}.jsonl`);
}

/**
 * @param {object} event
 * @param {{ dir?: string }} [opts]
 */
export async function appendJsonl(event, { dir = DEFAULT_DIR } = {}) {
  await fs.mkdir(dir, { recursive: true });
  const line = `${JSON.stringify({ ...event, ts: event.ts || new Date().toISOString() })}\n`;
  await fs.appendFile(dayFile(dir), line, 'utf8');
  return dayFile(dir);
}

function tracesDir() {
  return DEFAULT_DIR;
}
