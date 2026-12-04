/**
 * Lightweight BM25 for in-memory / hybrid fusion.
 */
const STOP = new Set([
  'a','o','os','as','de','da','do','das','dos','e','em','um','uma','para','com','por','no','na','nos','nas','the','and','of','to','in','for',
]);

export function tokenize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9$%\.\-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t && t.length > 1 && !STOP.has(t));
}

export function buildBm25Index(chunks, { k1 = 1.5, b = 0.75 } = {}) {
  const docs = chunks.map((c) => ({
    id: c.chunk_id,
    tokens: tokenize(c.text || c.content || ''),
  }));
  const N = docs.length || 1;
  const avgdl = docs.reduce((s, d) => s + d.tokens.length, 0) / N;
  const df = new Map();
  for (const d of docs) {
    for (const t of new Set(d.tokens)) df.set(t, (df.get(t) || 0) + 1);
  }

  function score(query) {
    const qTokens = tokenize(query);
    const results = [];
    for (const d of docs) {
      if (!d.tokens.length) continue;
      const tfMap = new Map();
      for (const t of d.tokens) tfMap.set(t, (tfMap.get(t) || 0) + 1);
      let s = 0;
      for (const t of qTokens) {
        const tf = tfMap.get(t) || 0;
        if (!tf) continue;
        const n = df.get(t) || 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        const denom = tf + k1 * (1 - b + (b * d.tokens.length) / avgdl);
        s += idf * ((tf * (k1 + 1)) / denom);
      }
      if (s > 0) results.push({ chunk_id: d.id, score: s });
    }
    return results.sort((a, b) => b.score - a.score);
  }

  return { score };
}
