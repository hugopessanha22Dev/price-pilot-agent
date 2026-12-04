# Spec Delta

## MODIFIED Requirements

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
