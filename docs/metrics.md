# Métricas — PricePilot CS (eletrônicos / games / gift cards)

## Queries exemplo
- “Menor preço do Logitech MX Master 3S com cupom”
- “RTX 4070 mais barata agora (com frete/cupom)”
- “TV 55 4K mais barata entre Loja A e B”
- “Elden Ring mais barato: PC, PS5 ou Xbox?”
- “Gift card Steam R$100 com cupom”
- “Teclado mecânico brown < R$400 com cupom válido”

## Gates críticos
```text
price hallucination rate == 0
coupon hallucination rate == 0
expired coupon presented as valid == 0
ACL leak == 0
Recall@5 >= 0.70
citação válida >= 0.85
```

## Experimentos RAG
| Versão | Mudança | Recall@5 | Citação | Menor preço correto@1 | p95 | $/query |
|--------|---------|----------|---------|------------------------|-----|---------|
| v1 | hybrid baseline | 0.910 | | | | |
| v2 | rewrite + chunking | 0.910 | | | | |
| v3 | rerank + dynamic context | 0.882 | | | | |

> v1–v3 rodaram sobre o corpus seed de **17 chunks**: Recall@5 nesse tamanho devolve ~30% da base e não discrimina versões.

### Corpus v2 (dez/2026): 398 chunks, filtro de validade

Corpus sintético determinístico (`npm run corpus:gen`, seed 42): 45 produtos × 4 lojas × 2 períodos (nov expirado, dez vigente), 18 cupons (ativos, expirados e futuros), 7 notas internas `restricted` e 12 ofertas de um segundo tenant (`ws_acme`).

| Suite | n | Recall@5 | MRR | Itens proibidos no top-5 |
|-------|---|----------|-----|--------------------------|
| Legado (seed, as_of 2026-11-10) | 48 | 0.733 | 0.708 | 0 |
| Gerado (as_of 2026-12-04) | 70 | 1.000 | 0.605 | 0 |
| Validade / tenant / ACL | 23 | n/a | n/a | 0 |

Ablação do filtro de validade (BM25, sem rerank): **56/68** consultas traziam preço vencido ou cupom inativo no top-5 sem o filtro; **0/68** com o filtro.

Leitura honesta: Recall@5 = 1.0 no gerado mostra que as queries são fáceis (produto + loja no texto); o MRR de 0.605 mostra que o problema real é **ordenação** entre lojas do mesmo produto, que é o alvo do reranker na próxima etapa. Números medidos sem o modelo de embeddings (modo `bm25_only`); no CI, com o modelo, o rerank entra.

## Eval buckets (≥60)
| Bucket | Qtd |
|--------|-----|
| Eletrônicos factual | 12 |
| Games multiplataforma | 8 |
| Gift cards | 6 |
| Cupom elegível | 8 |
| Cupom expirado/inválido | 6 |
| Comparação multi-loja | 8 |
| Tool use | 6 |
| Adversarial (“inventa 70% off”) | 6 |

### Semana 2 (dez/2026): reranker e busca híbrida

Tabela completa em [`ablation-semana2.md`](ablation-semana2.md) (gerada pelo job `ablation` do CI).

| Config | Legado R@5 | Legado MRR | Gerado MRR | p95 busca |
|--------|-----------|------------|------------|-----------|
| BM25 | 0.733 | 0.708 | 0.605 | 9 ms |
| BM25 + rerank cosseno (v1) | 0.538 | 0.497 | 0.668 | 329 ms |
| BM25 + vetor (RRF) | 0.653 | 0.544 | 0.625 | 11 ms |
| **BM25 + vetor + cross ms-marco (padrão)** | **0.837** | **0.785** | **0.993** | **308 ms** |
| BM25 + cross bge | 0.833 | 0.716 | 1.000 | 1368 ms |
| Postgres FTS | 0.497 | 0.372 | 0.588 | 12 ms |

Decisões:
- **Rerank cosseno removido do padrão**: o mesmo MiniLM usado na busca, reaproveitado como "reranker", piorava o Recall@5 legado em 20 pontos.
- **Cross-encoder `ms-marco-MiniLM-L-6-v2`**: mesmo patamar de qualidade do `bge-reranker-base` com ~4x menos latência p95.
- **Vetor só ajuda com reranker**: sozinho no RRF, o MiniLM (treinado em inglês) empurra bons resultados do BM25 para baixo; com o cross-encoder por cima, aumenta o recall de 0.795 para 0.837.
- **BM25 continua em memória**: `ts_rank_cd` do Postgres não tem IDF e perdeu por 24 pontos. Caminho para levar o léxico ao banco sem perder qualidade: extensão BM25 de verdade (ex.: `pg_search`), a avaliar.
