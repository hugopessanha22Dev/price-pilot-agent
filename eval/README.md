# Eval — PricePilot CS

## IDs relevantes

Usamos **`chunk_id`** estável no formato `doc_id::ord` (ex.: `offer-gpu-lojas::0`), gerado pelo ingest em `data/index/chunks.json`.

- Não usar só `doc_id` quando o doc tem várias seções (game Elden Ring vs FIFA).
- Após re-ingest, se o chunking mudar a ordem, regenere `eval/golden/queries.json` / `cases.json`.

## Datasets

| Arquivo | Uso |
|---------|-----|
| `golden/queries.json` | Subset F1 (compat `npm run eval`) |
| `golden/cases.json` | ≥60 casos F3 (buckets + suites retrieval/tool/safety), rodam com `as_of` 2026-11-10 |
| `golden/cases.generated.json` | Gerado por `npm run corpus:gen`: retrieval (com `forbidden_ids` de preço vencido), validity, tenant e acl |

## Comandos

```bash
npm run ingest          # garante índice
npm run eval -- --no-rerank --profile v2 --write-metrics
npm run eval -- --profile v3 --write-metrics
npm run eval:ci         # Recall@5 + safety fixtures (sem LLM)
npm run eval:judge      # opcional; skip limpo sem keys
```

### Exit codes (`eval` / `eval:ci`)

| Code | Significado |
|------|-------------|
| 0 | PASS |
| 1 | setup / dataset / índice |
| 2 | gate (Recall &lt; 0.70 ou safety) |

Calibração humana: `docs/eval-calibration.md`.
