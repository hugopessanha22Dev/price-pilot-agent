# Design

## Context

v1 hybrid Recall@5 = 0.91. Chunker simples; sem rerank; `/ask` aceita body/filtros sem bounds. Ver proposal — Why. Clean code: SRP por módulo (`chunk`, `rerank`, `context`, `requestGuards`); security CC-SEC-01/08.

## Goals / Non-Goals

**Goals:** chunk semântico; rerank cosine local; budget de contexto; API hardened; métricas v2/v3.

**Non-Goals:** cross-encoder pago; LangGraph; dataset ≥60; authN completa (só allowlist + bounds nesta change).

## Decisions

### 1. Chunking
Pipeline: normalizar → split por heading → dentro da seção, isolar blocos de tabela → pack por `maxChars` com overlap só em prosa.  
Alternativa: chunker por tokens tiktoken — rejeitada (dep extra; chars bastam no corpus atual).

### 2. Rerank
`retrieveLimit` (ex. 20) → embed query + textos dos hits → cosine → top `limit`. Embeddings já normalizados (MiniLM) ⇒ cosine = dot product.  
Alternativa: LLM-as-reranker — custo/latência; rejeitada na F1.

### 3. Dynamic context
Acumular `text.length` (+ overhead de metadados) até `maxContextChars` (default 6000).

### 4. API security
- `MAX_BODY_BYTES` (32KiB), `MAX_QUESTION_CHARS` (2000)
- Zod/manual allowlist filters
- `limit` clamped 1..20
- 500 sem `err.message`; log interno no server

### 5. Search SQL
Só chaves em `ALLOWED_FILTER_KEYS`; nunca concatenar key do user no SQL além do allowlist já filtrado.

## Risks / Trade-offs

- [Re-ingest muda chunk_ids] → Atualizar golden set se ordens mudarem; re-rodar eval.
- [Rerank sem embedding no hit] → Embed on-the-fly do `text` (latência); aceitável no MVP local.
- [Recall cai após chunking] → Registrar número real; não inventar métrica.

## Migration Plan

1. Implementar módulos + testes unitários.  
2. Hardening server.  
3. `npm run ingest` → `npm run eval -- --write-metrics` (ajustar writer para v2/v3).  
4. Rollback: reverter módulos; index antigo em git se versionado.
