# MCP (Fase 2)

Stdio MCP server exposing shared deal tools:

- `priceLookup`
- `compareOptions`
- `createQuoteDraft`
- `requestDiscountApproval`

```bash
npm run mcp
```

Local only (no network auth). Handlers reuse `src/agents/tools`.
