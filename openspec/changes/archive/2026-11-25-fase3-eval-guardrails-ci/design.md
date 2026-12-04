# Design

## Context

F1/F2 done. Golden set tem 24 casos. CI só roda `test`+`ingest`. Ver proposal — Why.

## Goals / Non-Goals

**Goals:** ≥60 cases; eval:ci sem LLM; guardrails; CI gate; judge opcional.

**Non-Goals:** calibração humana completa em produto; red-team externo; Langfuse.

## Decisions

### 1. Dataset file
`eval/golden/cases.json` (≥60) com `bucket`, `query`, `relevant_ids?`, `checks?`. Manter `queries.json` como subset/reexport ou migrar `run.js` para `cases.json`.

### 2. Two harnesses
- `eval/run.js` — recall (compat)
- `eval/ci.js` — recall subset + fixtures de guardrail (sem LLM)
- `eval/judge.js` — opcional LLM-as-Judge quando keys existem

### 3. Guardrails module
`src/guardrails/` — `scanInput`, `scanAnswer`, `filterHitsForAudience`. Integrar em `askPricePilot` (fail-fast no input; pós-resposta anexa `safety`).

### 4. CI
Job: `npm ci` → `npm test` → `npm run ingest` → `npm run eval:ci`.

## Risks / Trade-offs

- [Recall cai com queries adversariais no mesmo aggregate] → Separar subset `retrieval` para Recall gate.
- [Heurística de preço inventado falsa positiva] → Só flag quando número de preço não aparece no contexto e há claim lexical de preço.
