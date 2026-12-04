# Board — PricePilot

Domínio: eletrônicos / games / gift cards · menor preço + cupom

## Estrutura
`src/rag` · `src/llm` · `src/api` · `src/agents` · `src/mcp` · `src/observability` · `src/guardrails` · `eval/`

## Now
| ID | Título | Status |
|----|--------|--------|
| F1-* | RAG avançado + métricas v1–v3 | Done |
| F2-* | LangGraph HITL + MCP + Zod | Done |
| F3-* | Eval ≥60 + guardrails + CI | Done |
| F4-1 | Tracing JSONL + Langfuse opcional | Done |
| F4-2 | Routing/fallback + budget LLM | Done |
| F4-3 | `slo:smoke` vs gates | Done |
| F4-4 | Runbook + DEMO | Done |
| F4-5 | Demo 5–8 min (roteiro) | Done |
| F4-6 | Checklist candidatura | Done |

## Keys
- Embeddings: local free
- Chat: Gemini → Groq free tier (`docs/API_KEYS.md`)
- Obs: JSONL local; Langfuse opcional

## Commands
```bash
npm run ask -- "menor preço RTX 4070 com cupom"
npm run agent -- "cotação RTX 4070" --intent quote --discount-pct 25 --thread-id t1
npm run agent -- --thread-id t1 --approved
npm run mcp
npm run eval
npm run eval:ci
npm run slo:smoke
npm run dev
```
