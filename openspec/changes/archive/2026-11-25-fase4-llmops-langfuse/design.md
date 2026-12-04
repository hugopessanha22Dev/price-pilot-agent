# Design

## Context

`src/observability` é README stub. `.env.example` já tem `LANGFUSE_*`. LLM tem Gemini→Groq. CI não precisa Langfuse.

## Goals / Non-Goals

**Goals:** traces locais sempre; Langfuse quando keys; instrumentar chat/ask/agent; cost/call limits; SLO smoke; runbook+demo.

**Non-Goals:** Langfuse self-host; full OTel Collector em prod; dashboards Grafana; pacote candidatura completo (só checklist).

## Decisions

### 1. Tracer thin + exporters
API: `withSpan(name, attrs, fn)`, `flushTraces()`.
- `jsonl` → `data/traces/YYYY-MM-DD.jsonl` (gitignore)
- `langfuse` → SDK `langfuse` clássico se `LANGFUSE_PUBLIC_KEY` + `LANGFUSE_SECRET_KEY`

Evita `@langfuse/otel` + NodeSDK completo no MVP free; spans usam nomes/atributos compatíveis com OTel (`llm.provider`, `gen_ai.*`).

### 2. Cost / call limits
`LLM_MAX_CALLS_PER_PROCESS` + `LLM_MAX_EST_COST_USD` em config. Contador em memória; est. custo por provider (tabela fixa free-tier). Ultrapassou → erro estável `llm_budget_exceeded` (sem chamar provider).

### 3. SLO smoke
`npm run slo:smoke` — N buscas hybrid (sem LLM) + opcional 1 ask se keys; reporta p95 vs alvo 8s; exit 2 se p95 busca > gate configurável.

### 4. Demo / runbook
`docs/RUNBOOK.md`, `docs/DEMO.md`, `docs/CANDIDACY.md` (checklist).

## Risks

- [SDK Langfuse muda] → encapsular exporter; testes mockam sink local.
- [JSONL cresce] → um arquivo/dia; doc diz limpar `data/traces`.
