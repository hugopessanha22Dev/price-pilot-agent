# eval-suite Specification

## Purpose

Mantém um dataset de avaliação ≥60 casos por buckets de pricing e um harness que aplica gates determinísticos em CI.

## Requirements

### Requirement: Dataset size and buckets
O dataset de eval MUST conter no mínimo 60 casos e MUST cobrir os buckets: eletrônicos, games, gift cards, cupom elegível, cupom expirado/inválido, comparação, tool use e adversarial.

#### Scenario: Dataset meets minimum
- **WHEN** o harness carrega o dataset
- **THEN** MUST reportar `n >= 60` e pelo menos um caso em cada bucket listado

### Requirement: Deterministic CI harness
`npm run eval:ci` MUST executar sem exigir LLM keys e MUST falhar (exit != 0) se Recall@5 no subset de retrieval for &lt; 0.70 ou se checks determinísticos de safety falharem nos casos adversarial/fixture.

#### Scenario: CI gate fails on low recall
- **WHEN** Recall@5 agregado do subset retrieval fica abaixo de 0.70
- **THEN** o processo MUST terminar com código de saída diferente de zero
