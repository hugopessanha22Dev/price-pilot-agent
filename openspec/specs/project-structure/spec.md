# project-structure Specification

## Purpose

Define a organização do repositório PricePilot CS por domínio alinhada às fases do roadmap, para que RAG, API, agents, MCP, eval e observabilidade tenham lugares previsíveis sem misturar responsabilidades.

## Requirements

### Requirement: Domain module layout
O repositório MUST organizar o código de aplicação sob `src/` em módulos de domínio: `rag/` (retrieval, chunking, embeddings, hybrid search, pipeline de resposta), `llm/` (provedores e chat), `api/` (HTTP server e CLIs de entrada), `agents/`, `mcp/`, `guardrails/` e `observability/` com tracing/export ativo (`withSpan` / `flushTraces`).

#### Scenario: Contributor finds RAG code
- **WHEN** um contribuinte procura a lógica de hybrid search ou citações
- **THEN** o código correspondente MUST residir sob `src/rag/` (não em um `lib/` genérico plano)

#### Scenario: Future phase stubs exist
- **WHEN** o layout for aplicado
- **THEN** as pastas `src/agents/`, `src/mcp/` e `src/observability/` MUST existir; `src/observability` MUST exportar APIs de tracing utilizáveis pelos pipelines ask/LLM (não apenas README placeholder)

### Requirement: Stable user entrypoints
Scripts npm e entrypoints de usuário (`ask`, `ingest`, `dev`, `search`, `llm:smoke`, `eval`, `test`) MUST continuar funcionando após a reorganização; mudanças de path internas NÃO MUST exigir alteração do comando público documentado.

#### Scenario: Ask script still works
- **WHEN** o usuário executa `npm run ask -- "menor preço RTX 4070 com cupom"`
- **THEN** o comando MUST executar o pipeline de pergunta sem exigir um path de módulo diferente na CLI

### Requirement: Eval and docs homes
Datasets e harnesses de avaliação MUST viver sob `eval/`; documentação de fases, métricas e board MUST permanecer sob `docs/`; corpus seed MUST permanecer sob `data/corpus/`.

#### Scenario: Golden set location
- **WHEN** o golden set de retrieval for adicionado
- **THEN** os arquivos MUST residir sob `eval/` (por exemplo `eval/golden/`) e NÃO sob `src/`
