# Tasks

## 1. Deps e config

- [x] 1.1 Instalar `@langchain/langgraph`, `@langchain/core`, `@modelcontextprotocol/sdk` e bump `zod` para peer; verificar `npm test` baseline
- [x] 1.2 Estender `src/config.js` com threshold HITL e timeout de tools; verificar defaults

## 2. Tools

- [x] 2.1 Implementar schemas Zod + `priceLookup`/`compareOptions`/`createQuoteDraft`/`requestDiscountApproval` em `src/agents/tools/`; verificar testes unitários
- [x] 2.2 Implementar store de idempotência e drill de timeout; verificar testes de duplicate + timeout

## 3. Agent graph

- [x] 3.1 Implementar `StateGraph` + `MemorySaver` + HITL interrupt em `src/agents/graph.js`; verificar happy path e resume
- [x] 3.2 Expor CLI/`src/api/agent.js` e opcionalmente `POST /agent`; verificar comando documentado

## 4. MCP + docs

- [x] 4.1 Implementar `src/mcp/server.js` reutilizando tools; verificar listagem das 4 tools (teste ou smoke)
- [x] 4.2 Atualizar BOARD/README/START_HERE e `graphify update .`; marcar F2-* Done/parcial
