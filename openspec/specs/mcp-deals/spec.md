# mcp-deals Specification

## Purpose

Expõe as deal tools do PricePilot via servidor MCP local para assistentes/clients compatíveis.

## Requirements

### Requirement: MCP tool surface
O servidor MCP MUST registrar tools equivalentes a `priceLookup`, `compareOptions`, `createQuoteDraft` e `requestDiscountApproval`.

#### Scenario: Tool list includes deal tools
- **WHEN** o servidor MCP inicia e lista tools
- **THEN** os quatro nomes de deal tools MUST estar presentes

### Requirement: Shared business logic
As implementações MCP MUST reutilizar o mesmo módulo de tools do agente (sem duplicar regras de preço/idempotência).

#### Scenario: MCP priceLookup matches agent tool
- **WHEN** a mesma query é executada via tool do agente e via handler MCP
- **THEN** os `chunk_id` retornados MUST ser consistentes para o mesmo índice
