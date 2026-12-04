# Spec Delta

## MODIFIED Requirements

### Requirement: Metrics table baseline row
Após medições bem-sucedidas da Fase 1, `docs/metrics.md` MUST registrar Recall@5 nas linhas de experimento aplicáveis: v1 (hybrid baseline), e após esta change também v2 (chunking semântico) e v3 (rerank + dynamic context) quando as pipelines correspondentes forem avaliadas. Campos ainda não medidos MAY permanecer vazios.

#### Scenario: v1 row filled after baseline
- **WHEN** o eval de retrieval completar com sucesso na configuração hybrid atual
- **THEN** a tabela de experimentos RAG em `docs/metrics.md` MUST conter Recall@5 preenchido na linha v1

#### Scenario: v2 and v3 rows after advanced RAG
- **WHEN** o eval rodar após chunking semântico e após rerank+contexto dinâmico
- **THEN** `docs/metrics.md` MUST conter Recall@5 preenchido nas linhas v2 e v3
