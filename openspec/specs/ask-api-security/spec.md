# ask-api-security Specification

## Purpose

Define limites e validação na trust boundary do endpoint HTTP `/ask` para reduzir abuso, injection via filtros e vazamento de detalhes internos.

## Requirements

### Requirement: Request size and question bounds
O servidor MUST rejeitar bodies acima de um tamanho máximo configurado e perguntas vazias ou acima do comprimento máximo, com status 4xx e código de erro estável (sem stack trace).

#### Scenario: Oversized question rejected
- **WHEN** `question` excede o comprimento máximo permitido
- **THEN** a resposta MUST ser 400 com erro estável (ex.: `question_too_long`)

### Requirement: Filter allowlist
Filtros enviados pelo cliente MUST ser restritos a chaves allowlisted (`category`, `store`, `platform`, `doc_type`, `workspace_id`); chaves desconhecidas MUST ser ignoradas ou rejeitadas — NÃO MUST ser interpoladas em SQL/identificadores.

#### Scenario: Unknown filter key ignored or rejected
- **WHEN** o body inclui `filters: { "drop_table": "x" }`
- **THEN** a chave NÃO MUST influenciar a query de retrieval nem aparecer em SQL dinâmico

### Requirement: Safe error responses
Em falhas internas, a API MUST retornar `internal_error` sem expor `err.message` detalhado ao cliente em modo padrão.

#### Scenario: Internal failure hides details
- **WHEN** o handler encontra uma exceção inesperada
- **THEN** o JSON de erro MUST NÃO incluir a mensagem bruta da exceção
