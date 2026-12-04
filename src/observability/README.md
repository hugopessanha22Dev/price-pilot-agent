# Observability (Fase 4)

Tracing OTel-shaped para ask / LLM / agent.

## Sinks

| Sink | Quando |
|------|--------|
| JSONL `data/traces/YYYY-MM-DD.jsonl` | Sempre (se `OBSERVABILITY_DISABLED` ≠ 1) |
| Langfuse cloud | `LANGFUSE_PUBLIC_KEY` + `LANGFUSE_SECRET_KEY` |

## API

```js
import { withSpan, flushTraces } from '../observability/index.js';

await withSpan('my.op', { key: 'v' }, async () => { /* ... */ });
await flushTraces();
```

## Budget

- `LLM_MAX_CALLS_PER_PROCESS`
- `LLM_MAX_EST_COST_USD`

Ver `docs/RUNBOOK.md` e `docs/API_KEYS.md`.
