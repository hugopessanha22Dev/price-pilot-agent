# Agents (Fase 2)

LangGraph.js deal workflow with checkpoints + HITL.

## Flow

`retrieveAndTools` → (`humanApproval` if discount ≥ threshold) → `composeAnswer`

## Commands

```bash
npm run agent -- "menor preço RTX 4070 com cupom"
npm run agent -- "cotação RTX 4070" --intent quote --discount-pct 25 --thread-id t1
npm run agent -- --thread-id t1 --approved
```

HTTP: `POST /agent`, `POST /agent/resume`
