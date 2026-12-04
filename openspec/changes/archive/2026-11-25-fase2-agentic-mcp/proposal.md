# Proposal

## Why

A Fase 1 (RAG + métricas) está fechada. O PDF de ação e o BACKLOG pedem Fase 2: workflow agentic com estado/checkpoints, HITL em desconto crítico, MCP com tools corporativas, structured outputs Zod e drills de falha — sem isso o sistema não demonstra “agents em produção”.

## What Changes

- Introduzir LangGraph.js (`StateGraph` + `MemorySaver`) com fluxo retrieve → tools → HITL condicional → resposta.
- Tools determinísticas: `priceLookup`, `compareOptions`, `createQuoteDraft`, `requestDiscountApproval`.
- HITL via `interrupt` quando desconto/aprovação ultrapassa threshold configurável.
- Idempotência de quote por chave estável.
- MCP server Node expondo as mesmas tools.
- CLI/`POST` agent + testes de timeout, duplicate quote e resume de interrupt.
- **Não BREAKING** no `/ask` RAG existente.

## Capabilities

### New Capabilities

- `deal-agent`: orquestração agentic de deals (estado, tools, HITL, resume).
- `deal-tools`: contratos Zod e comportamento das tools de preço/comparação/quote/aprovação.
- `mcp-deals`: servidor MCP que expõe as deal tools.

### Modified Capabilities

- (nenhuma)

## Impact

- Deps: `@langchain/langgraph`, `@langchain/core`, `@modelcontextprotocol/sdk`; possível bump de `zod`.
- Código: `src/agents/**`, `src/mcp/**`, `src/api/agent.js`, `package.json`, board/docs.
- Fora de escopo: Langfuse, dataset ≥60, auth OAuth completa no MCP.
