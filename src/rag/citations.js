const CITATION_RE = /\[cite:([^\]]+)\]/gi;

export function extractCitationIds(answer) {
  const ids = new Set();
  const re = new RegExp(CITATION_RE.source, 'gi');
  let match;
  while ((match = re.exec(String(answer ?? '')))) {
    for (const part of match[1].split(/[,;]/)) {
      const id = part.trim();
      if (id && id.length <= 128) ids.add(id);
    }
  }
  return [...ids];
}

export function validateCitations(answer, hits) {
  const allowed = new Set((hits || []).map((h) => h.chunk_id));
  const cited = extractCitationIds(answer);
  const valid = cited.filter((id) => allowed.has(id));
  const invalid = cited.filter((id) => !allowed.has(id));
  return {
    cited,
    valid,
    invalid,
    citation_valid_ratio: cited.length ? valid.length / cited.length : 0,
    has_citations: cited.length > 0,
  };
}
