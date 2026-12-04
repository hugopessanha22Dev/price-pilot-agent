# Proposal

## Why

Fases 1–3 entregaram RAG medido, agents/MCP e gates de eval/safety. O backlog exige Fase 4 (LLMOps): observar traces, controlar custo/fallback, validar SLOs sob carga e fechar com runbook + demo — sem isso o sistema não é operável nem demonstrável.

## What Changes

- Módulo real em `src/observability` (substituir stub): spans OTel-shaped + sink local JSONL + export opcional Langfuse.
- Instrumentar `chat` / `askPricePilot` / agent com traces e metadados (provider, latência, fallback).
- Routing/fallback já existente + limites de custo/chamadas configuráveis.
- Script de smoke SLO (latência/falha) sem exigir Langfuse.
- Runbook + roteiro de demo 5–8 min + checklist de pacote candidatura.
- Docs/API keys para Langfuse; board F4 Done.
- **Não BREAKING** se keys Langfuse ausentes (no-op / só JSONL local).

## Capabilities

### New Capabilities

- `llm-observability`: tracing de pedidos LLM/RAG, export Langfuse opcional, flush em CLIs.
- `ops-runbook`: runbook operacional, smoke de SLO e artefatos de demo.

### Modified Capabilities

- `project-structure`: pasta `src/observability` deixa de ser stub e passa a módulo ativo.

## Impact

- `src/observability/**`, `src/llm/llm.js`, `src/rag/rag.js`, `src/agents/**` (leve), `src/config.js`, `.env.example`, `docs/**`, `package.json`, testes.
