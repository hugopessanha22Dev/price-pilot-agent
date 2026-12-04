# retrieval-rerank Specification

## Purpose

Define reranking semântico local e seleção dinâmica de contexto após o hybrid search, para priorizar chunks relevantes ao LLM sem APIs pagas de rerank.

## Requirements

### Requirement: Local embedding rerank
Após o retrieval inicial, o sistema MUST reordenar candidatos por similaridade de cosseno entre o embedding da query (rewritten quando disponível) e o texto dos chunks, usando o modelo de embeddings local do projeto.

#### Scenario: More relevant chunk rises
- **WHEN** o top lexical traz um chunk pouco relacionado e um candidato mais semântico na lista expandida
- **THEN** o rerank MUST poder elevar o candidato semântico acima do lexical fraco na lista final enviada ao contexto

### Requirement: Dynamic context budget
A seleção de contexto MUST respeitar um orçamento máximo de caracteres configurável e MUST incluir chunks em ordem de score de rerank até esgotar o orçamento, sem ultrapassar o limite por mais de um chunk (último chunk que cabe).

#### Scenario: Budget stops inclusion
- **WHEN** o orçamento é menor que a soma dos textos dos top hits
- **THEN** o contexto MUST omitir os hits de menor prioridade que não caibam
