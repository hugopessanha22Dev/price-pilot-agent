# Backlog — PricePilot CS

Domínio: **eletrônicos (mouse, teclado, GPU, TV, monitor) + games multiplataforma + gift cards**.  
Objetivo de produto: **sempre procurar o menor preço com cupom válido**.  
Stack: JavaScript (Node.js)

# Backlog semana a semana — PricePilot CS

Domínio: Sales/CS · melhores preços · **JavaScript (Node.js)**  
Legenda: 🔵 prática · 🟡 falar sobre · 🔴 LinkedIn

## Semana 1 — Fase 0 (6–8h) 🔵 + 🔴

### F0-1 · Problema/persona/jobs
- Done: README §1 (já preenchido) revisado

### F0-2 · Corpus + metadata + ACL
- Done: seeds revisados; schema `workspace_id`/`account_id` ok

### F0-3 · SLOs + metrics
- Done: `docs/metrics.md` com alvos (já preenchido)

### F0-4 · Scaffold Node.js
- Done: `package.json`, `src/`, `docker-compose.yml`, Vitest, `.env.example`, CI placeholder
- Scripts: `dev`, `ingest`, `test`, `eval`

### F0-5 · LinkedIn kickoff 🔴
- 20 perfis-alvo; 5 interações; calendário 3–4h/sem

### F0-6 · Amarelo 🟡
- 1-pager RAG vs long-context vs LoRA/QLoRA

**Checkpoint:** repo JS sobe + corpus seed + board criado.

---

## Semanas 2–3 — Fase 1a · Hybrid RAG (JS)

### F1-1 · Ingestão + embeddings (Node)
- Parse markdown/JSON de `data/corpus` → Postgres/pgvector

### F1-2 · Hybrid search BM25 + pgvector + filters
- Filtros: product_line, region, currency, effective dates, sensitivity

### F1-3 · Golden set 20–30 queries + Recall@K
- Queries de preço/promo/comparação

### F1-4 · Respostas com citações de price sheet
- Check determinístico cite→chunk

### F1-5 · LinkedIn 🔴
- Engajamento semanal; rascunho post #1

---

## Semana 4 — Fase 1b · RAG avançado

### F1-6 · Semantic chunking + query rewriting (JS)
### F1-7 · Rerank + dynamic context → v3 metrics table
### F1-8 · Anti-alucinação de preço (recusar sem fonte)
### F1-9 · Post EN #1 🔴 — hybrid→rewrite→rerank on pricing corpus
### F1-10 · Amarelo 🟡 — managed API vs vLLM

---

## Semanas 5–6 — Fase 2 · Agentic + MCP (JS)

### F2-1 · LangGraph.js workflow + checkpoints
### F2-2 · HITL manager approval (desconto > threshold)
### F2-3 · MCP server Node com tools
- `priceLookup`, `compareOptions`, `createQuoteDraft`, `requestDiscountApproval`
### F2-4 · Zod structured outputs + idempotência
### F2-5 · Failure drills (timeout, duplicate quote, interrupt)
### F2-6 · Post EN #2 🔴 — agentic failure modes on discount approval
### F2-7 · Amarelo 🟡 — multi-tenant agentic systems

---

## Semanas 7–8 — Fase 3 · Eval & safety

### F3-1 · Dataset ≥60 (pricing buckets)
### F3-2 · Harness JS: deterministic + LLM-as-Judge
### F3-3 · Guardrails: injection, price inventado, discount abuse, ACL/margin
### F3-4 · CI gates no GitHub Actions
### F3-5 · Calibração humana
### F3-6 · Post EN #3 🔴 — gating pricing agents in CI

---

## Semanas 9–10 — Fase 4 · LLMOps

### F4-1 · OTel + Langfuse JS
### F4-2 · Routing/fallback/cost limits
### F4-3 · Load/failure vs SLOs
### F4-4 · Runbook + arquitetura
### F4-5 · Demo 5–8 min
### F4-6 · Pacote candidatura 🔴

## WIP limits
- Máx. 2 issues azuis in-progress
- Sem Fase N+1 sem checkpoint N
- Post só com métrica/artefato real
