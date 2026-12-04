# Tasks

## 1. Dataset e harness

- [x] 1.1 Criar `eval/golden/cases.json` com ≥60 casos e buckets; verificar contagens
- [x] 1.2 Implementar `eval/ci.js` (Recall subset + safety fixtures) e script `eval:ci`; verificar exit codes
- [x] 1.3 Judge opcional `eval/judge.js` + doc calibração; verificar skip limpo sem keys

## 2. Guardrails

- [x] 2.1 Implementar `src/guardrails` (input/answer/ACL filter) + testes; verificar injection/OLD50/cite
- [x] 2.2 Integrar guardrails em `askPricePilot`; verificar bloqueio de injection

## 3. CI e board

- [x] 3.1 Atualizar `.github/workflows/ci.yml` com `npm run eval:ci`
- [x] 3.2 Atualizar BOARD/README/START_HERE + `graphify update .`; marcar F3 Done
