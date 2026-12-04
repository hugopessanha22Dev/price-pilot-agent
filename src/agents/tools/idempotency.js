/**
 * In-process idempotency store for quote drafts (MVP).
 */

const store = new Map();

export function sanitizeIdempotencyKey(key) {
  return String(key || '')
    .trim()
    .slice(0, 128)
    .replace(/[^\w.:-]/g, '_');
}

export function getIdempotent(key) {
  const safe = sanitizeIdempotencyKey(key);
  if (!safe) return null;
  return store.get(safe) || null;
}

export function setIdempotent(key, value) {
  const safe = sanitizeIdempotencyKey(key);
  if (!safe) throw new Error('invalid_idempotency_key');
  store.set(safe, value);
  return value;
}

/** Test helper */
export function clearIdempotencyStore() {
  store.clear();
}
