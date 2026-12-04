# Proposal

## Why

A Fase 0 e a maior parte da Fase 1 do PricePilot CS já estão feitas (ingest, hybrid search, rewrite + citações), mas o código ainda fica concentrado em `src/lib/` plano e o próximo gate do PDF de ação — **medir Recall@K antes de abrir agents** — ainda não existe (`BOARD.md` aponta F1-3 como Next). Sem layout alinhado às fases e sem métricas, o projeto não engata a sequência estratégica nem gera o artefato do primeiro post LinkedIn.

## What Changes

- Reorganizar o código-fonte em pastas por domínio alinhadas ao roadmap (RAG, LLM, API, stubs para agents/MCP/observabilidade), sem mudar comportamento externo.
- Atualizar imports, scripts npm e docs (`START_HERE`, BOARD, README) para o novo layout.
- Introduzir golden set de 20–30 queries de preço/cupom/comparação e runner de Recall@K (e métricas relacionadas) preenchendo a tabela v1 de `docs/metrics.md`.
- Deixar placeholders claros para Fases 2–4, sem implementar agents/eval adversarial/LLMOps ainda.
- **Não BREAKING** para a API HTTP `/ask` nem para os scripts de usuário finais (`npm run ask|ingest|dev|eval`), desde que os entrypoints permaneçam estáveis.

## Capabilities

### New Capabilities

- `project-structure`: convenções de organização do repositório por domínio (RAG, LLM, API, agents, MCP, observabilidade, eval, docs) e regras de onde código/docs de cada fase vivem.
- `retrieval-evaluation`: avaliação de retrieval com golden set, Recall@K e registro de baseline de métricas da Fase 1.

### Modified Capabilities

- (nenhuma — ainda não há specs baseline em `openspec/specs/`)

## Impact

- Código: `src/**`, `tests/**`, `eval/**`, possivelmente `package.json` (paths dos scripts).
- Docs: `docs/BOARD.md`, `docs/metrics.md`, `START_HERE.md`, trechos de `README.md`.
- Dados: novo dataset em `eval/` (golden queries); corpus em `data/corpus` permanece.
- Dependências: nenhuma nova obrigatória para o layout; eval pode reutilizar Vitest/Node já existentes.
- Fora de escopo agora: LangGraph/MCP (Fase 2), dataset ≥60 adversarial (Fase 3), Langfuse/OTel (Fase 4), posts LinkedIn (só preparar artefato métrico).
