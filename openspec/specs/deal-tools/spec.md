# deal-tools Specification

## Purpose

Define as tools corporativas de deal com contratos Zod, execução idempotente de quotes e falhas controladas (timeout).

## Requirements

### Requirement: Core deal tools
O sistema MUST oferecer `priceLookup`, `compareOptions`, `createQuoteDraft` e `requestDiscountApproval` com entrada/saída validada por Zod.

#### Scenario: priceLookup returns cited offers
- **WHEN** `priceLookup` é chamado com uma query de produto presente no corpus
- **THEN** MUST retornar hits com `chunk_id` e NÃO MUST inventar preços fora das fontes

### Requirement: Idempotent quote drafts
`createQuoteDraft` MUST aceitar `idempotency_key` e MUST retornar o mesmo draft (mesmo `quote_id`) para a mesma chave dentro do processo.

#### Scenario: Duplicate key returns same quote
- **WHEN** `createQuoteDraft` é chamado duas vezes com a mesma `idempotency_key` e payload equivalente
- **THEN** ambas as respostas MUST compartilhar o mesmo `quote_id`

### Requirement: Tool timeout failure mode
Tools MUST respeitar um timeout configurável e falhar de forma explícita (`error: timeout`) quando excedido, sem hang infinito.

#### Scenario: Forced timeout
- **WHEN** uma tool é invocada com timeout artificial menor que a duração da operação
- **THEN** MUST rejeitar/retornar erro de timeout observável no teste de drill
