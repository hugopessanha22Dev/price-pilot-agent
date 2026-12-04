# Tasks

## 1. Reorganizar layout de `src/`

- [x] 1.1 Criar `src/rag/`, `src/llm/`, `src/api/`, `src/agents/`, `src/mcp/`, `src/observability/` e READMEs stub nas três pastas futuras; verificar que as pastas existem no disco
- [x] 1.2 Mover módulos RAG/DB para `src/rag/` e LLM para `src/llm/` (preferir `git mv`); verificar que `src/lib/` fica vazio ou removido
- [x] 1.3 Mover entrypoints (`server`, `ask`, `search`, `ingest`, `llm-smoke`) para `src/api/` e atualizar `package.json` scripts; verificar `npm run ask --help`/usage e `node src/api/server.js` sobem sem erro de import
- [x] 1.4 Atualizar imports em `tests/**` e demais arquivos; verificar `npm test` passa

## 2. Docs e board pós-layout

- [x] 2.1 Atualizar `START_HERE.md`, trechos de path no `README.md` e `docs/BOARD.md` (nota de estrutura); verificar que os comandos documentados batem com `package.json`

## 3. Golden set e Recall@K (F1-3)

- [x] 3.1 Inspecionar IDs estáveis em `data/index/chunks.json` (ou Postgres) e decidir `chunk_id` vs `doc_id`+seção; documentar a escolha em `eval/README.md`
- [x] 3.2 Criar `eval/golden/queries.json` com 20–30 casos (eletrônicos, games, gift cards, cupom, comparação) e `relevant_ids`; verificar JSON válido e contagem >= 20
- [x] 3.3 Implementar `eval/run.js` calculando Recall@K (default K=5) via `hybridSearch`, com pass/fail vs 0.70 e erro claro se índice vazio; verificar `npm run eval` imprime Recall@5
- [x] 3.4 Adicionar teste Vitest do cálculo de Recall (casos sintéticos) em `tests/`; verificar `npm test` cobre o helper de métrica
- [x] 3.5 Preencher linha v1 em `docs/metrics.md` com Recall@5 medido e marcar F1-3 Done no `docs/BOARD.md`; verificar board e tabela atualizados

## 4. Integração final

- [x] 4.1 Rodar `npm test` + `npm run eval` + um `npm run ask` de smoke; verificar gate Recall reportado e ask ainda responde com citações
- [x] 4.2 Rodar `graphify update .` após os moves; verificar `graphify-out/graph.json` atualizado

## Workflow follow-up

- Archive a change depois da review/apply (`openspec archive`).
- Próximo change sugerido: F1-6/F1-7 (semantic chunking + rerank → v2/v3 metrics) **somente se** v1 estiver registrada; agents (Fase 2) só depois.
