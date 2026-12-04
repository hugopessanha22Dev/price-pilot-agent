/**
 * Temporal validity of pricing documents.
 *
 * Offers, coupons and gift-card price lists carry effective_from / effective_to
 * (ISO dates, YYYY-MM-DD). Outside that window the price or coupon is stale and
 * must not reach the LLM context: an expired coupon presented as valid is the
 * main failure mode of a deals assistant.
 */

/** Doc types whose content stops being true after effective_to. */
export const TIME_BOUND_DOC_TYPES = Object.freeze(['offer', 'coupon', 'gift_card']);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Today's date in the business time zone, as YYYY-MM-DD.
 * PRICEPILOT_AS_OF overrides it (reproducible demos and evals).
 */
export function todayIso({ timeZone = 'America/Sao_Paulo' } = {}) {
  const override = process.env.PRICEPILOT_AS_OF;
  if (override && ISO_DATE.test(override)) return override;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Normalize an as-of value. Returns null for anything that is not YYYY-MM-DD,
 * so callers never interpolate untrusted strings.
 * @param {unknown} value
 */
export function normalizeAsOf(value) {
  if (value == null || value === '') return null;
  const s = String(value).trim().slice(0, 10);
  return ISO_DATE.test(s) ? s : null;
}

/**
 * @param {object} meta chunk metadata
 * @param {string} asOf YYYY-MM-DD
 * @returns {boolean} false when the doc is time-bound and asOf is outside its window
 */
export function isValidOn(meta, asOf) {
  if (!asOf) return true;
  if (!TIME_BOUND_DOC_TYPES.includes(String(meta?.doc_type || ''))) return true;
  const from = normalizeAsOf(meta?.effective_from);
  const to = normalizeAsOf(meta?.effective_to);
  if (from && asOf < from) return false;
  if (to && asOf > to) return false;
  return true;
}
