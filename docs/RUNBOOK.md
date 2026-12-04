# Runbook — PricePilot CS

## Saúde rápida

```bash
npm run ingest
npm test
npm run eval:ci
npm run slo:smoke
```

| Sintoma | Checagem | Ação |
|---------|----------|------|
| Recall@5 &lt; 0.70 | `npm run eval:ci` | Re-ingest; revisar golden `relevant_ids`; checar rerank |
| Injection passa | `npm test -- tests/guardrails.test.js` | Ajustar `src/guardrails/input.js` |
| LLM timeout / quota | `npm run llm:smoke` | Trocar provider (`LLM_PROVIDER=groq`) ou esperar rate limit |
| `llm_budget_exceeded` | env `LLM_MAX_CALLS_PER_PROCESS` | Subir limite ou reiniciar processo |
| Traces vazios | `data/traces/*.jsonl` | Confirmar `OBSERVABILITY_DISABLED` ≠ 1; CLIs chamam `flushTraces` |
| Langfuse sem dados | keys em `.env` | Ver `docs/API_KEYS.md`; sink local continua funcionando |

## Incidentes

### LLM down (Gemini + Groq)
1. `npm run search -- "RTX 4070"` — retrieval deve funcionar offline.
2. Respostas `ask`/`agent` falham até keys voltarem.
3. Comunicar CS: usar catálogo/search manual.

### Gate CI vermelho
1. Olhar job `eval:ci` (Recall vs safety).
2. Safety fail → fixture adversarial / guardrail.
3. Não mergear com exit 2.

### Disco de traces
Limpar `data/traces/` periodicamente (não versionado).

## Observabilidade

- Local: JSONL em `data/traces/YYYY-MM-DD.jsonl`
- Cloud: Langfuse quando `LANGFUSE_PUBLIC_KEY` + `LANGFUSE_SECRET_KEY`
- Spans: `rag.askPricePilot`, `llm.chat`, `agent.run`
