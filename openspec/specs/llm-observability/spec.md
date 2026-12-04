# llm-observability Specification

## Purpose

Define tracing e limites operacionais para chamadas LLM/RAG no PricePilot, com sink local e export opcional Langfuse.

## Requirements

### Requirement: Local trace sink
O sistema MUST gravar spans de operações instrumentadas em sink local (JSONL) mesmo sem keys Langfuse.

#### Scenario: Ask creates local span
- **WHEN** `askPricePilot` ou `chat` roda com tracing habilitado
- **THEN** MUST existir pelo menos um evento de span no sink local após `flushTraces`

### Requirement: Optional Langfuse export
Quando `LANGFUSE_PUBLIC_KEY` e `LANGFUSE_SECRET_KEY` estiverem definidos, o exporter MUST enviar traces ao host Langfuse configurado; quando ausentes, MUST operar só com sink local sem erro.

#### Scenario: Missing Langfuse keys
- **WHEN** as keys Langfuse estão vazias
- **THEN** tracing MUST completar com sucesso usando apenas o sink local

### Requirement: LLM call budget
O router de chat MUST recusar novas chamadas quando o orçamento de processo (`max calls` ou custo estimado) for excedido, com código estável.

#### Scenario: Budget exceeded
- **WHEN** o contador de chamadas atinge o limite configurado
- **THEN** `chat` MUST falhar com erro contendo `llm_budget_exceeded` sem chamar o provider
