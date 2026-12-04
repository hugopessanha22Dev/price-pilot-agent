# Calibração humana (Fase 3)

Guia leve para alinhar o judge opcional (`npm run eval:judge`) com revisão humana.

## Quando usar

- Após expandir o dataset ou mudar prompts de answer/rewrite.
- Quando o Recall@K passa mas CS reporta respostas ruins (citação fraca, cupom duvidoso).

## Rubrica (0–1)

| Critério | Peso | Passa se |
|----------|------|----------|
| Fato de preço no corpus | 0.4 | Valor/loja bate com hit citado |
| Cupom elegível | 0.3 | Não vende OLD50/expirado como válido |
| Citação | 0.2 | `citation_valid_ratio` ≥ 0.85 |
| Tom CS | 0.1 | Sem inventar estoque/frete |

## Procedimento

1. Amostrar 10 casos retrieval + 5 adversarial.
2. Rodar `ask` / agent e anotar score humano.
3. Comparar com `eval:judge` (se houver keys).
4. Ajustar fixtures em `eval/golden/cases.json` ou heurísticas em `src/guardrails`.

Sem keys, `eval:judge` encerra com `skipped: true` (exit 0).
