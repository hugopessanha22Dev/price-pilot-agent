# PricePilot — start

Domínio: **eletrônicos + games + gift cards · menor preço com cupom**  
Stack: JavaScript (Node ≥20)

## Pastas (app)

```text
src/rag/            retrieval, chunking, embeddings, hybrid search, ask
src/llm/            Gemini → Groq
src/api/            server + CLIs (ask, ingest, search, agent)
src/agents/         LangGraph HITL
src/mcp/            MCP tools (stdio)
src/guardrails/     injection / preço / cupom / ACL
src/observability/  traces JSONL + Langfuse opcional
eval/               golden ≥60 + eval:ci + slo:smoke
data/corpus/        seed de produtos/ofertas/cupons
data/index/         índice gerado pelo ingest (não editar)
docs/               board, runbook, demo, API keys
tests/              Vitest
```

Ferramentas de agente (`.cursor/`, `.claude/`, `openspec/`, `graphify-out/`) ficam na raiz e **não** fazem parte do runtime do app.

## API keys

| Key | Precisa? | Para quê |
|-----|----------|----------|
| *(nenhuma)* | — | `ingest` / `search` / `eval:ci` (embeddings locais) |
| `GEMINI_API_KEY` | **sim** (ou Groq) | `ask`, `agent`, rewrite |
| `GROQ_API_KEY` | recomendado | fallback se Gemini falhar |
| `LANGFUSE_*` | opcional | dashboard de traces |
| OpenAI / Anthropic | **não** | não usados no MVP free |

Detalhes: `docs/API_KEYS.md`

## Subir agora

```bash
npm run ingest
npm run llm:smoke
npm run ask -- "menor preço RTX 4070 com cupom"
npm run dev
```

Ops: `docs/RUNBOOK.md` · Demo: `docs/DEMO.md` · Board: `docs/BOARD.md`
