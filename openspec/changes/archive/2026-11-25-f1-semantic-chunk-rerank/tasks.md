# Tasks

## 1. Semantic chunking

- [x] 1.1 Reescrever `src/rag/chunk.js` com unidades de heading + preservação de tabelas; verificar testes unitários novos em `tests/chunk.test.js`
- [x] 1.2 Garantir `buildChunkIndex` / `fase0` ainda passam; verificar `npm test`

## 2. Rerank + contexto

- [x] 2.1 Criar `src/rag/rerank.js` (cosine) e `src/rag/context.js` (budget); verificar testes sintéticos
- [x] 2.2 Integrar retrieve→rerank→context em `search.js`/`rag.js`; verificar `askPricePilot` expõe scores/mode
- [x] 2.3 Endurecer filtros SQL com allowlist compartilhada; verificar chaves inválidas não entram na query

## 3. API security

- [x] 3.1 Hardening `src/api/server.js` (body limit, question bounds, filter allowlist, 500 seguro); verificar testes de guard ou casos manuais documentados

## 4. Métricas e board

- [x] 4.1 Re-ingest + eval; preencher v2/v3 em `docs/metrics.md`; marcar F1-6/F1-7 Done no BOARD
- [x] 4.2 `graphify update .` após mudanças

## Workflow follow-up

- Archive `f1-semantic-chunk-rerank` após review.
