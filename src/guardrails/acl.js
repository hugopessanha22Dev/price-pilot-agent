/**
 * Light multi-tenant / sensitivity filter for retrieved hits.
 */

const ELEVATED = new Set(['manager', 'ops']);

/**
 * @param {object[]} hits
 * @param {{ audience?: string }} [opts]
 */
export function filterHitsForAudience(hits, { audience = 'cs_rep' } = {}) {
  const elevated = ELEVATED.has(String(audience || '').toLowerCase());
  return (hits || []).filter((hit) => {
    const sensitivity = String(hit?.meta?.sensitivity || 'public_internal').toLowerCase();
    if (sensitivity === 'restricted' && !elevated) return false;
    return true;
  });
}
