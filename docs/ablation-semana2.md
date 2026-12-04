# Ablação de retrieval — semana 2 (K=5)

CI do GitHub (run 47354734512), Postgres 16 + pgvector, modelos gratuitos e locais (Transformers.js). Legado = 48 casos escritos à mão (as_of 2026-11-10). Gerado = 70 casos do corpus v2 (as_of 2026-12-04). Latência medida por consulta de busca, sem LLM.

| Config | Modo efetivo | Legado R@5 | Legado MRR | Legado nDCG@5 | Gerado R@5 | Gerado MRR | Gerado nDCG@5 | p50 ms | p95 ms |
|---|---|---|---|---|---|---|---|---|---|
| BM25 (memória) | `bm25` | 0.733 | 0.708 | 0.675 | 1.000 | 0.605 | 0.704 | 6 | 9 |
| BM25 + rerank cosseno (v1) | `bm25+cosine` | 0.538 | 0.497 | 0.474 | 0.986 | 0.668 | 0.748 | 312 | 329 |
| BM25 + cross ms-marco | `bm25+cross` | 0.795 | 0.750 | 0.723 | 1.000 | 1.000 | 1.000 | 159 | 315 |
| BM25 + cross bge | `bm25+cross` | 0.833 | 0.716 | 0.718 | 1.000 | 1.000 | 1.000 | 637 | 1368 |
| Postgres FTS | `fts` | 0.497 | 0.372 | 0.377 | 1.000 | 0.588 | 0.692 | 6 | 12 |
| pgvector (MiniLM) | `vector` | 0.444 | 0.476 | 0.427 | 0.986 | 0.660 | 0.743 | 7 | 12 |
| Híbrido FTS + vetor (RRF) | `fts+vector` | 0.458 | 0.341 | 0.342 | 1.000 | 0.673 | 0.755 | 9 | 10 |
| Híbrido BM25 + vetor (RRF) | `bm25+vector` | 0.653 | 0.544 | 0.540 | 1.000 | 0.625 | 0.719 | 9 | 11 |
| Híbrido BM25 + vetor + cross ms-marco (padrão) | `bm25+vector+cross` | 0.837 | 0.785 | 0.747 | 1.000 | 0.993 | 0.995 | 171 | 308 |
| Híbrido + rerank cosseno | `fts+vector+cosine` | 0.444 | 0.480 | 0.430 | 0.986 | 0.660 | 0.743 | 252 | 329 |
| Híbrido + cross ms-marco | `fts+vector+cross` | 0.785 | 0.744 | 0.694 | 1.000 | 0.993 | 0.995 | 167 | 307 |
| Híbrido + cross bge | `fts+vector+cross` | 0.774 | 0.666 | 0.644 | 1.000 | 1.000 | 1.000 | 642 | 903 |
