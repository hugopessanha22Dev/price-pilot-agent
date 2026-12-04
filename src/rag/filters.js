/**
 * Allowlisted retrieval filters (CC-SEC-01 / CC-SEC-08).
 * Unknown keys are dropped — never interpolated into SQL identifiers.
 */
import { appConfig } from '../config.js';

const ALLOWED_FILTER_KEYS = Object.freeze([
  'category',
  'store',
  'platform',
  'doc_type',
  'workspace_id',
]);

const ALLOWED_SET = new Set(ALLOWED_FILTER_KEYS);

/**
 * @param {unknown} input
 * @returns {Record<string, string>}
 */
export function sanitizeFilters(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};

  const maxLen = appConfig.limits.maxFilterValueLength;
  const out = {};
  for (const key of ALLOWED_FILTER_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const value = input[key];
    if (value == null || value === '') continue;
    const asString = String(value).trim();
    if (!asString || asString.length > maxLen) continue;
    if (/[\u0000-\u001f<>;`]/.test(asString)) continue;
    out[key] = asString;
  }
  return out;
}

export function isAllowedFilterKey(key) {
  return ALLOWED_SET.has(key);
}
