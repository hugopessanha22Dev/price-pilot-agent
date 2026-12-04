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
