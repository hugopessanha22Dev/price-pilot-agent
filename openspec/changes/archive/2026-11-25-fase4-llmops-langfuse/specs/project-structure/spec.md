# Spec Delta

## Purpose

Atualiza a estrutura do projeto para tratar `src/observability` como módulo ativo de LLMOps.

## MODIFIED Requirements

### Requirement: Domain module layout
O repositório MUST organizar o código de aplicação sob `src/` em módulos de domínio: `rag/` (retrieval, chunking, embeddings, hybrid search, pipeline de resposta), `llm/` (provedores e chat), `api/` (HTTP server e CLIs de entrada), `agents/`, `mcp/`, `guardrails/` e `observability/` com tracing/export ativo (`withSpan` / `flushTraces`).

#### Scenario: Contributor finds RAG code
- **WHEN** um contribuinte procura a lógica de hybrid search ou citações
- **THEN** o código correspondente MUST residir sob `src/rag/` (não em um `lib/` genérico plano)

#### Scenario: Future phase stubs exist
- **WHEN** o layout for aplicado
- **THEN** as pastas `src/agents/`, `src/mcp/` e `src/observability/` MUST existir; `src/observability` MUST exportar APIs de tracing utilizáveis pelos pipelines ask/LLM (não apenas README placeholder)
