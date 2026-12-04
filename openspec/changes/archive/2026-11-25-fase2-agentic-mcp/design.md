# Design

## Context

Fase 1 estável. Stubs em `src/agents` e `src/mcp`. Stack permanece Node ESM. Ver proposal — Why.

## Goals / Non-Goals

**Goals:** LangGraph StateGraph + MemorySaver; 4 tools Zod; HITL interrupt; MCP stdio; drills; clean modules.

**Non-Goals:** OAuth MCP remoto; Postgres checkpointer; Langfuse; substituir `/ask` RAG.

## Decisions

### 1. LangGraph.js + Zod bump
Usar `@langchain/langgraph` + `@langchain/core`. Peer exige `zod ^3.25.32` → bump Zod menor, sem migrar a Zod 4 ainda.

### 2. Graph topology
`retrieve` → `runTools` → `approvalGate` (conditional) → `composeAnswer` → END  
`approvalGate` chama `interrupt` se `needsApproval`.

### 3. Tools module shared
`src/agents/tools/*.js` exporta funções puras + schemas. Agent graph e MCP importam os mesmos handlers.

### 4. Idempotency store
`Map` in-memory no processo (MVP). Chave = `idempotency_key` sanitizada.

### 5. MCP transport
Stdio via `@modelcontextprotocol/sdk` — padrão local para Claude/Cursor. HTTP MCP fica para depois.

### 6. Discount threshold
`appConfig.agent.discountApprovalThresholdPct` default 10 (percent). `requestDiscountApproval` marca `needsApproval` se `discount_pct >= threshold`.

## Risks / Trade-offs

- [LangGraph API muda rápido] → Pin versions; encapsular em `src/agents/graph.js`.
- [MemorySaver perde estado no restart] → Documentado; Postgres checkpointer na Fase 4.
- [MCP sem auth] → Apenas local stdio; não expor rede.

## Migration Plan

1. Install deps + bump zod.  
2. Tools + tests.  
3. Graph + HITL tests.  
4. MCP server + script.  
5. Board/README.
