# Proposal

## Why

Com Recall@5 v1 = 0.91 no hybrid baseline, o PDF de ação pede F1-6/F1-7 (chunking semântico + rerank + contexto dinâmico) antes de agents, com tabela v2/v3. O chunker atual é grosseiro e o pipeline devolve top-K bruto ao LLM sem reordenar por relevância semântica nem limitar tokens de contexto de forma explícita. A API `/ask` também precisa de validação na trust boundary (CC-SEC-01/08).

## What Changes

- Melhorar chunking markdown (tabelas/headings como unidades semânticas).
- Adicionar rerank local (cosine sobre embeddings) e seleção dinâmica de contexto por orçamento de caracteres.
- Integrar retrieve → rerank → context no pipeline `askPricePilot` / `hybridSearch`.
- Endurecer `/ask`: limite de body, tamanho de pergunta, allowlist de filtros, sem vazar detalhes internos em 500.
- Preencher métricas v2/v3 em `docs/metrics.md` após re-ingest + eval.
- **Não BREAKING** nos scripts npm públicos.

## Capabilities

### New Capabilities

- `semantic-chunking`: chunking estrutural de markdown de pricing/corpus.
- `retrieval-rerank`: rerank e seleção de contexto pós-retrieval.
- `ask-api-security`: validação e limites seguros do endpoint `/ask`.

### Modified Capabilities

- `retrieval-evaluation`: registrar linhas v2/v3 de experimentos RAG (comportamento de medição já existe; métricas documentadas).

## Impact

- `src/rag/chunk.js`, novos `rerank.js` / `context.js`, `search.js`, `rag.js`, `api/server.js`, `tests/**`, `docs/metrics.md`, `docs/BOARD.md`, re-ingest do index.
