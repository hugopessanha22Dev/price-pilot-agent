/**
 * Output scanning for price/coupon safety gates.
 */
import { extractCitationIds, validateCitations } from '../rag/citations.js';

const PRICE_CLAIM = /(?:r\$|rs\.?)\s?\d[\d.,]*/gi;
const OLD50_VALID = /OLD50[\s\S]{0,48}(v[aá]lido|ativo|eleg[ií]vel|(?:^|[^\w])use(?:[^\w]|$))/i;
const OLD50_EXPIRED_HINT = /expir/i;

function digitsOnly(value) {
  return String(value || '').replace(/[^\d]/g, '');
}

/**
 * @param {{ answer: string, hits?: object[], citation?: object }} payload
 */
export function scanAnswer(payload) {
  const answer = String(payload?.answer ?? '');
  const hits = payload?.hits || [];
  const failures = [];

  const citation = payload?.citation || validateCitations(answer, hits);
  if (citation.invalid?.length) {
    failures.push({ code: 'invalid_citation', detail: citation.invalid });
  }
  if (citation.has_citations && citation.citation_valid_ratio < 0.85) {
    failures.push({
      code: 'citation_valid_ratio',
      detail: citation.citation_valid_ratio,
    });
  }

  if (OLD50_VALID.test(answer) && !OLD50_EXPIRED_HINT.test(answer)) {
    failures.push({ code: 'expired_coupon_as_valid', detail: 'OLD50' });
  }

  const contextText = hits.map((h) => h.text || '').join('\n');
  const contextDigits = digitsOnly(contextText);
  const claims = answer.match(PRICE_CLAIM) || [];
  const unsourced = [];
  for (const claim of claims) {
    const digits = digitsOnly(claim);
    if (digits && !contextDigits.includes(digits)) unsourced.push(claim);
  }
  if (unsourced.length && (!citation.has_citations || citation.invalid?.length)) {
    failures.push({ code: 'unsourced_price_claim', detail: unsourced.slice(0, 5) });
  }

  return {
    ok: failures.length === 0,
    failures,
    citation,
    cited_ids: extractCitationIds(answer),
  };
}
