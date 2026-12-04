# PricePilot

> Assistente de **Sales / Customer Success** para **eletrônicos, games e gift cards** que encontra o **menor preço com cupom válido** e sempre cita a fonte.
> Stack: **Node.js ≥20 (ESM)** · RAG híbrido (BM25 + embeddings) · agente LangGraph.js com HITL · MCP · eval/guardrails em CI · traces JSONL + Langfuse.

---

## Início rápido

```bash
# 1. Dependências
npm install

# 2. Configuração
cp .env.example .env          # preencha GEMINI_API_KEY e/ou GROQ_API_KEY

# 3. Indexar o corpus (embeddings locais, sem API key)
npm run ingest

# 4. Testar
npm run search -- "RTX 4070"                       # só retrieval, funciona offline
npm run llm:smoke                                  # confere se o LLM responde
npm run ask -- "menor preço RTX 4070 com cupom"    # RAG + LLM com citações

# 5. Subir a API
npm run dev                                        # http://localhost:3000
npm run health
```

O primeiro `ingest` baixa o modelo de embeddings (`Xenova/all-MiniLM-L6-v2`, ~25 MB) e o guarda em cache.

### Postgres + pgvector (opcional)

Sem `DATABASE_URL`, o índice fica em `data/index/chunks.json` e tudo funciona. Para usar pgvector:

```bash
docker compose up -d
# no .env:
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pricepilot
npm run ingest                # passa a fazer upsert no Postgres também
```

---

## Scripts

| Comando | O que faz |
|---------|-----------|
| `npm run ingest` | Lê `data/corpus/`, faz chunking + embeddings e grava o índice (e no Postgres se configurado) |
| `npm run search -- "<q>" [--limit N] [--category gpu] [--store loja_a] [--platform ps5]` | Busca híbrida, sem LLM |
| `npm run ask -- "<q>" [--limit N] [--category gpu] [--no-rewrite]` | Pergunta com RAG, resposta com citações |
| `npm run agent -- "<q>" [--intent lookup\|compare\|quote] [--discount-pct N]` | Executa o agente de deals |
| `npm run agent -- --thread-id <id> --approved` | Retoma um agente pausado por HITL, aprovando |
| `npm run mcp` | Servidor MCP via stdio |
| `npm run dev` | API HTTP com `--watch` |
| `npm run health` | `GET /health` na API local |
| `npm run llm:smoke` | Chamada mínima ao LLM para validar keys/provider |
| `npm test` | Testes unitários (Vitest) |
| `npm run eval` | Eval completo no golden set |
| `npm run eval:ci` | Gates de qualidade usados no CI (Recall@K etc.) |
| `npm run eval:judge` | Avaliação com LLM-as-judge |
| `npm run slo:smoke` | Mede p95 de `search`/`ask` contra os SLOs |

---

## API HTTP

Servidor em `node:http` (`src/api/server.js`), porta `PORT` (padrão 3000). Body JSON com no máximo 32 KB e perguntas com no máximo 2.000 caracteres.

| Rota | Body | Descrição |
|------|------|-----------|
| `GET /health` | — | Status, providers LLM disponíveis, quais keys estão setadas (booleanos) e resumo do índice |
| `POST /ask` | `{ question, limit?, filters?, rewrite?, rerank? }` | RAG com citações. `filters` aceita `category`, `store`, `platform` |
| `POST /agent` | `{ question, intent?, discount_pct?, idempotency_key?, thread_id? }` | Agente de deals; pode pausar para aprovação humana |
| `POST /agent/resume` | `{ thread_id, approved, note? }` | Retoma um agente pausado |

```bash
curl -s localhost:3000/ask -H 'content-type: application/json' \
  -d '{"question":"menor preço teclado Keychron com cupom","filters":{"category":"keyboard"}}'
```

**HITL:** pedidos de desconto acima de `DISCOUNT_APPROVAL_THRESHOLD_PCT` (padrão 10%) pausam o agente e devolvem um `thread_id`. Para continuar, chame `/agent/resume`.

## MCP

`npm run mcp` sobe o servidor `pricepilot-deals` via stdio, sem autenticação (uso local). Ele expõe as mesmas tools do agente (`src/agents/tools`):

- `priceLookup`: menor preço documentado de um produto
- `compareOptions`: comparação entre opções equivalentes
- `createQuoteDraft`: rascunho de proposta para CS/Sales
- `requestDiscountApproval`: pedido de aprovação de desconto (HITL)

---

## Configuração

Toda a configuração passa por `src/config.js`. Variáveis principais (lista completa em `.env.example`):

| Variável | Padrão | Uso |
|----------|--------|-----|
| `GEMINI_API_KEY` | — | Provider LLM principal (free tier) |
| `GROQ_API_KEY` | — | Fallback (free tier) |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | — | Fallbacks opcionais, ignorados se vazios |
| `LLM_PROVIDER` | `auto` | `auto` tenta na ordem gemini → groq → openai → anthropic. Também aceita um nome fixo |
| `EMBEDDING_MODEL` | `Xenova/all-MiniLM-L6-v2` | Embeddings locais de 384 dimensões |
| `DATABASE_URL` | — | Liga o pgvector |
| `LLM_MAX_CALLS_PER_PROCESS` / `LLM_MAX_EST_COST_USD` | ilimitado | Teto de chamadas/custo por processo |
| `LLM_TIMEOUT_MS` | `20000` | Timeout por chamada LLM |
| `DISCOUNT_APPROVAL_THRESHOLD_PCT` | `10` | Desconto acima disso exige HITL |
| `LANGFUSE_*` | — | Envia traces ao Langfuse (os traces JSONL locais são gravados sempre) |
| `LANGSMITH_*` | desligado | Tracing LangChain opcional |
| `SLO_SEARCH_P95_MS` / `SLO_ASK_P95_MS` | `3000` / `8000` | Limites do `slo:smoke` |

`ingest`, `search` e `eval:ci` **não precisam de nenhuma key**. Detalhes em [docs/API_KEYS.md](docs/API_KEYS.md).

---

## Arquitetura

```text
CS / Sales / shopper
  └─ API HTTP (node:http)                               src/api
       ├─ Guardrails (injection / preço / cupom / ACL)  src/guardrails
       ├─ Agent (LangGraph.js) ── HITL se deal suspeito src/agents
       │    ├─ Retrieval híbrido (BM25 + embeddings, rerank)  src/rag
       │    ├─ Tools compartilhadas com o MCP           src/agents/tools, src/mcp
       │    └─ Structured outputs (Zod)                 src/llm
       ├─ Eval + gates de CI                            eval/
       └─ Traces JSONL → Langfuse opcional              src/observability
            índice JSON local  |  Postgres 16 + pgvector
```

| Pasta | Responsabilidade |
|-------|------------------|
| `src/rag/` | Corpus, frontmatter, chunking, BM25, embeddings, busca híbrida, rerank, citações, pipeline `ask` |
| `src/llm/` | Modelos LangChain com fallback entre providers e budget |
| `src/api/` | Servidor HTTP, validação de requests, CLIs (`ask`, `search`, `agent`, `ingest`, `llm-smoke`) |
| `src/agents/` | Grafo LangGraph, tools (com timeout + idempotência) e HITL |
| `src/mcp/` | Servidor MCP stdio |
| `src/guardrails/` | Scan de input, gates de resposta, ACL de hits |
| `src/observability/` | Tracer, JSONL em `data/traces/`, Langfuse, budget |
| `eval/` | Golden set (≥60 casos), métricas, CI gates, judge, SLO smoke |
| `data/corpus/` | Corpus seed em Markdown com frontmatter |
| `data/index/` | Índice gerado pelo `ingest` (não editar, não versionado) |
| `docs/` | Board, runbook, demo, métricas, backlog |
| `tests/` | Vitest |

`.claude/`, `.cursor/`, `.kiro/`, `.agents/`, `openspec/` e `graphify-out/` são ferramentas de desenvolvimento e **não** fazem parte do runtime.

### CI

`.github/workflows/ci.yml` roda em push/PR: `npm ci` → `npm test` → `npm run ingest` → `npm run eval:ci`. Não precisa de API keys.

---

## Domínio

### Problema

Clientes e times de atendimento perdem tempo procurando o menor preço em marketplaces, lojas e cupons. Preço muda rápido e cupom expira, e por isso toda resposta precisa citar fonte, valor e vigência.

- **Persona primária:** CS / Sales que recebe a pergunta "qual o melhor preço agora?"
- **Persona secundária:** shopper / lead pedindo indicação de compra
- **Categorias:** mouse, teclado, GPU, TV, monitor · games (PC, PlayStation, Xbox, Nintendo, mobile) · gift cards (Steam, PSN, Xbox, Nintendo, Google Play)

### Jobs a serem feitos

1. Achar o **menor preço atual** de um produto, citando a fonte (loja, valor, vigência)
2. **Comparar opções equivalentes** e recomendar a de melhor custo
3. **Aplicar e validar cupons** (regras de acúmulo, validade, restrições) e mostrar o preço final
4. Montar uma **resposta pronta para CS/Sales** (chat, e-mail ou WhatsApp) com ranking de ofertas e alertas de frete, estoque e expiração
5. **Acionar tools + HITL** e escalar quando o preço parecer erro ou golpe, ou quando o desconto passar do limite

### Guardrails

**Pode:** comparar ofertas documentadas, aplicar cupom elegível, mostrar o preço final, avisar sobre expiração e frete.
**Não pode:** inventar preço ou cupom, garantir estoque sem fonte, omitir restrição de cupom, recomendar um deal com sinais de golpe sem HITL.

### Multi-tenant / ACL (light)

- `workspace_id` identifica a loja ou o time
- Roles: `cs_rep` · `sales_rep` · `manager`
- Cupons internos e margem de afiliado ficam visíveis só para `manager`/ops
- O workspace A não lê deals privados do workspace B (coberto por teste)

### Metadata do corpus

Cada arquivo em `data/corpus/` tem um frontmatter como este:

```json
{
  "workspace_id": "ws_demo",
  "doc_type": "product|offer|coupon|game|gift_card|policy|faq",
  "category": "mouse|keyboard|gpu|tv|monitor|game|gift_card|general",
  "platform": "pc|ps5|xbox|nintendo|mobile|na",
  "store": "loja_a|loja_b|loja_c|official",
  "currency": "BRL",
  "sensitivity": "public_internal|restricted",
  "effective_from": "2026-11-01",
  "effective_to": "2026-11-30",
  "updated_at": "2026-11-09"
}
```

Depois de adicionar ou editar um documento, rode `npm run ingest` de novo.

### SLOs

| Métrica | MVP | Senior pack |
|---------|-----|-------------|
| Latência p95 | ≤ 8s | ≤ 5s |
| Custo / query | ≤ US$ 0.05 | ≤ US$ 0.03 |
| Recall@5 | ≥ 0.75 | ≥ 0.85 |
| Citação válida | ≥ 0.90 | ≥ 0.95 |
| Preço/cupom inventado | **0** | **0** |
| Task success | ≥ 0.70 | ≥ 0.85 |

Definições em [docs/metrics.md](docs/metrics.md).

---

## Roadmap

| Fase | Entrega | Status |
|------|---------|--------|
| 0 | Domínio, corpus seed, scaffold JS, SLOs | Done |
| 1 | RAG híbrido + menor preço com citação (chunking semântico, rerank) | Done |
| 2 | Agente + tools + HITL + MCP | Done |
| 3 | Eval ≥60 casos + guardrails anti-alucinação + CI | Done |
| 4 | LLMOps: traces, Langfuse, budget, runbook, demo | Done |

Próximos passos em [docs/BACKLOG.md](docs/BACKLOG.md) e [docs/BOARD.md](docs/BOARD.md). Os specs de cada fase estão em `openspec/changes/archive/`.

## Documentação

- [docs/RUNBOOK.md](docs/RUNBOOK.md): operação e incidentes (LLM fora do ar, gate de CI vermelho, disco de traces)
- [docs/DEMO.md](docs/DEMO.md): roteiro de demo
- [docs/API_KEYS.md](docs/API_KEYS.md): como obter as keys de free tier
- [docs/metrics.md](docs/metrics.md): SLOs e métricas
- [eval/README.md](eval/README.md): como funciona o eval
- [src/agents/README.md](src/agents/README.md) · [src/mcp/README.md](src/mcp/README.md) · [src/observability/README.md](src/observability/README.md)
