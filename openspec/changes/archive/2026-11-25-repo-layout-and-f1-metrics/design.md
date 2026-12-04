# Design

## Context

Estado observado: `src/lib/` concentra RAG + LLM + DB; entrypoints soltos em `src/*.js`; `eval/run.js` é stub; BOARD marca F1-3 (golden set + Recall@K) como Next; PDF de ação exige métricas antes de agents. Ver `proposal.md` — Why.

## Goals / Non-Goals

**Goals:**
- Mover módulos sem mudar contratos públicos (`askPricePilot`, `hybridSearch`, scripts npm).
- Deixar árvore pronta para Fases 2–4 (pastas stub + docs).
- Substituir o stub de eval por medição real de Recall@K no hybrid atual (= “v1”).

**Non-Goals:**
- Implementar rerank/v3, LangGraph, MCP, Langfuse ou dataset ≥60 nesta change.
- Migrar stack para TypeScript ou Python.
- Alterar schema Postgres/pgvector além do necessário para ler IDs de chunk no eval.

## Decisions

### 1. Layout alvo de `src/`

```text
src/
  rag/           # bm25, chunk, corpus, embeddings, frontmatter, search, rag, db (acesso index)
  llm/           # llm.js, openai.js (compat)
  api/           # server.js, ask.js, search.js, ingest.js, llm-smoke.js
  agents/        # stub Fase 2 (+ README)
  mcp/           # stub Fase 2 (+ README)
  observability/ # stub Fase 4 (+ README)
```

**Por quê:** espelha os ramos azuis do roadmap sem forçar abstrações prematuras.  
**Alternativa:** monorepo `packages/*` — rejeitada (overhead alto para um único serviço Node).  
**Alternativa:** manter `lib/` e só criar stubs — rejeitada (não resolve a confusão atual).

Mapeamento sugerido (arquivo → destino):

| Atual | Novo |
|-------|------|
| `src/lib/bm25.js`, `chunk.js`, `corpus.js`, `embeddings.js`, `frontmatter.js`, `search.js`, `rag.js`, `db.js` | `src/rag/` |
| `src/lib/llm.js`, `openai.js` | `src/llm/` |
| `src/server.js`, `ask.js`, `search.js`, `ingest.js`, `llm-smoke.js` | `src/api/` |
| — | `src/agents/README.md`, `src/mcp/README.md`, `src/observability/README.md` |

Opcional: thin re-exports em `src/lib/*.js` por uma sprint para suavizar imports de testes — preferência: atualizar imports de uma vez e remover `src/lib/`.

### 2. Eval F1-3

```text
eval/
  golden/queries.json   # { id, query, relevant_ids[], category?, filters? }
  run.js                # Recall@K sobre hybridSearch
  README.md
```

- Reutilizar `hybridSearch` (sem LLM) para Recall@K — barato, estável, alinhado ao PDF (“não abrir agents antes de medir”).
- IDs relevantes: preferir `chunk.id` / `doc_id` já presentes no index (`data/index/chunks.json` / Postgres).
- Script: `npm run eval` continua apontando para `eval/run.js`; adicionar `npm run eval:retrieval` se quisermos separar o stub futuro da Fase 3.
- Saída: JSON + resumo textual com Recall@5 e pass/fail vs 0.70; atualizar `docs/metrics.md` v1 manualmente ou via flag `--write-metrics`.

**Alternativa:** LLM-as-Judge já na F1 — rejeitada (Fase 3; polui o baseline de retrieval).

### 3. Ordem de apply

1. Criar pastas stub + mover arquivos + ajustar imports/testes.  
2. Rodar `npm test` + smoke `ask`/`search`.  
3. Autorar golden set a partir do corpus atual.  
4. Implementar Recall@K e preencher metrics v1.  
5. Atualizar BOARD (F1-3 Done) e START_HERE.

## Risks / Trade-offs

- [Imports quebrados em massa] → Mitigação: mover + atualizar em um PR/commit único; Vitest como gate.
- [IDs de chunk instáveis após re-ingest] → Mitigação: golden set referencia IDs estáveis (`doc_id` + âncora de título/seção) ou regenera IDs com script documentado.
- [Recall@5 < 0.70 no baseline] → Mitigação: registrar o número real na v1; próximo trabalho vira F1-6/F1-7 (chunking/rerank), não pular para agents.
- [Stubs virarem código morto] → Mitigação: README em cada stub com ponteiro ao BACKLOG da fase.

## Migration Plan

1. Apply layout (git mv preferível para preservar histórico).  
2. Ajustar `package.json` scripts se entrypoints mudarem de `src/*.js` → `src/api/*.js`.  
3. Atualizar docs de comando.  
4. Rollback: reverter o commit de move; eval pode ser revertido independentemente.

## Open Questions

- Preferência de ID no golden set: `chunk_id` do index atual vs `doc_id` + rank de seção (decidir na apply ao inspecionar `chunks.json`).
- Manter ou não shims temporários em `src/lib/` (default: remover na mesma change).
