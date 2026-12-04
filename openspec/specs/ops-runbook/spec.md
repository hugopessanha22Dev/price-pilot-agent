# ops-runbook Specification

## Purpose

Documentação e scripts para operar, medir SLOs e demonstrar o PricePilot (Fase 4).

## Requirements

### Requirement: SLO smoke script
O repositório MUST expor `npm run slo:smoke` que mede latência de retrieval (e ask opcional) e reporta comparação com alvos de `docs/metrics.md`.

#### Scenario: Smoke without Langfuse
- **WHEN** o script roda sem keys Langfuse
- **THEN** MUST completar e imprimir resumo JSON com p95 e `pass`/`fail`

### Requirement: Runbook and demo docs
O projeto MUST incluir runbook operacional e roteiro de demo de 5–8 minutos referenciando comandos reais (`ingest`, `eval:ci`, `ask`, `agent`).

#### Scenario: Docs exist
- **WHEN** um operador abre `docs/RUNBOOK.md` e `docs/DEMO.md`
- **THEN** MUST encontrar passos de incidente (LLM down, Recall gate) e o roteiro de demo
