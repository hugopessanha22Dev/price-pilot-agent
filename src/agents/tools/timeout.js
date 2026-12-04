import { appConfig } from '../../config.js';

/**
 * Fail-fast wrapper for tool calls (F2 failure drill).
 */
export function withToolTimeout(promise, ms, label = 'tool') {
  const timeoutMs = Math.max(1, Number(ms) || appConfig.agent.toolTimeoutMs);
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label}_timeout`);
      err.code = 'timeout';
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
