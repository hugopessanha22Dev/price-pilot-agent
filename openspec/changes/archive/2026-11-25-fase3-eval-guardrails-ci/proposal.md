# Proposal

## Why

Fases 1–2 entregaram RAG medido e agents/MCP. O PDF exige Fase 3 para tornar o sistema confiável: dataset ≥60 por buckets, harness determinístico + judge, guardrails (injection, preço/cupom inventado, ACL) e gates no CI antes de publish/merge.

## What Changes

- Expandir eval para ≥60 casos nos buckets de `docs/metrics.md`.
- Harness CI determinístico (Recall@K + checks de safety sem LLM obrigatório).
- LLM-as-Judge opcional quando houver keys.
- Módulo `src/guardrails` integrado ao pipeline ask/agent.
- GitHub Actions: `test` + `eval:ci` (+ ingest).
- Doc leve de calibração humana.
- **Não BREAKING** nos scripts existentes (`eval` continua).

## Capabilities

### New Capabilities

- `eval-suite`: dataset versionado ≥60 e harness de gates.
- `safety-guardrails`: validação de input/output contra injection, alucinação de preço/cupom, cupom expirado e ACL.

### Modified Capabilities

- `retrieval-evaluation`: CI deve falhar se Recall@5 &lt; 0.70 no subset de retrieval.

## Impact

- `eval/**`, `src/guardrails/**`, `src/rag/rag.js` / API leve, `.github/workflows/ci.yml`, board/docs.
