# API keys — modo FREE

## Já resolvido (sem key)
**Embeddings / hybrid search** = Transformers.js local (`Xenova/all-MiniLM-L6-v2`).

```bash
npm run ingest
npm run search -- "menor preço RTX 4070 com cupom"
```

## Próximas fases (chat / agent / rewrite) — Gemini + Groq free tier

Ordem padrão do projeto: **Gemini primeiro**, **Groq como fallback**.

### 1) Google Gemini (free tier)
1. Acesse https://aistudio.google.com/apikey
2. Crie uma API key
3. No `.env`:
```env
GEMINI_API_KEY=sua_key
GEMINI_MODEL=gemini-3.1-flash-lite
LLM_PROVIDER=auto
```

### 2) Groq (free tier)
1. Acesse https://console.groq.com/keys
2. Crie uma API key
3. No `.env`:
```env
GROQ_API_KEY=sua_key
GROQ_MODEL=openai/gpt-oss-20b
```

### Testar
```bash
npm run llm:smoke
```

Se as duas keys existirem e Gemini falhar (quota/rate limit), o client tenta Groq automaticamente.

## 3) OpenAI e Anthropic (opcionais)

O chat passa por LangChain. Sem essas keys, elas ficam fora da fila. Com a key, entram depois de Gemini e Groq.

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-3-5-haiku-latest
```

`GET /health` mostra `keys` e `llm_providers` sem revelar o segredo. Só aparece o provider cuja key está preenchida.

## 4) Langfuse (opcional — Fase 4)

Traces locais em `data/traces/` funcionam **sem** Langfuse.

1. Crie projeto em https://cloud.langfuse.com (free)
2. Copie Public / Secret keys
3. No `.env`:
```env
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_HOST=https://cloud.langfuse.com
```

CLIs (`ask`, `agent`) chamam `flushTraces()` ao final. Sem keys → só JSONL.

## 5) LangSmith (opcional)

Traces das chamadas LangChain. Sem key, fica desligado.

```env
LANGSMITH_TRACING=false
LANGSMITH_API_KEY=
LANGSMITH_PROJECT=price-pilot
```

Para ligar: crie a key em https://smith.langchain.com, cole em `LANGSMITH_API_KEY` e mude `LANGSMITH_TRACING` para `true`.

## Budget / SLO (opcional)

```env
LLM_MAX_CALLS_PER_PROCESS=50
LLM_MAX_EST_COST_USD=0.05
SLO_SEARCH_P95_MS=3000
SLO_ASK_P95_MS=8000
```

## Ordem quando `LLM_PROVIDER=auto`

Gemini, depois Groq, depois OpenAI, depois Anthropic. Provider sem key é pulado.
