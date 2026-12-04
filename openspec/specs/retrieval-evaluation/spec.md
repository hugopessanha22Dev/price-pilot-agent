# retrieval-evaluation Specification

## Purpose

Estabelece avaliação mensurável de retrieval (golden set + Recall@K) para o PricePilot CS, bloqueando avanço para agents sem baseline numérica alinhada aos SLOs da Fase 1.

## Requirements

### Requirement: Golden set of pricing queries
O sistema MUST manter um golden set versionado com no mínimo 20 e no máximo 30 queries cobrindo eletrônicos, games multiplataforma, gift cards, cupons e comparação multi-loja. Cada caso MUST declarar a query e os identificadores de chunks/documentos relevantes esperados.

#### Scenario: Golden set size and coverage
- **WHEN** o harness de eval da Fase 1 for executado pela primeira vez com o dataset completo
- **THEN** MUST existir pelo menos 20 casos e cobertura de pelo menos três categorias de produto/domínio do corpus

#### Scenario: Expected relevance ids present
- **WHEN** um caso do golden set for carregado
- **THEN** o caso MUST incluir um campo de IDs relevantes esperados não vazio para cálculo de Recall@K

### Requirement: Recall@K measurement
O harness de avaliação MUST calcular Recall@K (K configurável, padrão K=5) sobre o hybrid search atual e reportar o valor agregado do golden set. O gate documentado Recall@5 >= 0.70 em `docs/metrics.md` MUST ser refletido no relatório (pass/fail explícito). Em CI (`eval:ci`), a falha do gate MUST falhar o job.

#### Scenario: Eval run produces Recall@5
- **WHEN** o usuário executa o comando de eval de retrieval
- **THEN** a saída MUST incluir Recall@5 numérico e indicação se o gate 0.70 foi atingido

#### Scenario: Empty index fails clearly
- **WHEN** o índice/corpus necessário estiver ausente ou vazio
- **THEN** o harness MUST falhar com erro claro e NÃO MUST reportar Recall@K falso-positivo

#### Scenario: CI fails below gate
- **WHEN** `npm run eval:ci` roda e Recall@5 &lt; 0.70
- **THEN** o exit code MUST ser diferente de zero

### Requirement: Metrics table baseline row
Após medições bem-sucedidas da Fase 1, `docs/metrics.md` MUST registrar Recall@5 nas linhas de experimento aplicáveis: v1 (hybrid baseline), e após esta change também v2 (chunking semântico) e v3 (rerank + dynamic context) quando as pipelines correspondentes forem avaliadas. Campos ainda não medidos MAY permanecer vazios.

#### Scenario: v1 row filled after baseline
- **WHEN** o eval de retrieval completar com sucesso na configuração hybrid atual
- **THEN** a tabela de experimentos RAG em `docs/metrics.md` MUST conter Recall@5 preenchido na linha v1

#### Scenario: v2 and v3 rows after advanced RAG
- **WHEN** o eval rodar após chunking semântico e após rerank+contexto dinâmico
- **THEN** `docs/metrics.md` MUST conter Recall@5 preenchido nas linhas v2 e v3
