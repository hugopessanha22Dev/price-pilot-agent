---
workspace_id: ws_demo
doc_type: coupon
category: general
platform: na
store: official
currency: BRL
sensitivity: public_internal
effective_from: 2026-11-01
effective_to: 2026-11-30
updated_at: 2026-11-09
---

# Cupons ativos (demo)

| Código | Desconto | Tetos / regras | Lojas | Validade |
|--------|----------|----------------|-------|----------|
| TECH10 | 10% | min R$200; eletrônicos | A, C | até 2026-11-30 |
| GAMER5 | 5% | games, periféricos, GPU | B, C | até 2026-11-25 |
| FULL15 | 15% | teto R$70; não gift card | A, C | até 2026-11-18 |
| GAME15 | 15% | só jogos digitais PC | Digital A | até 2026-11-20 |
| GIFT3 | 3% | só gift cards | A, B | até 2026-11-28 |
| OLD50 | 50% | EXPIRADO | A | expirou 2026-10-01 |

Regras:
- Não inventar cupom.
- Não apresentar `OLD50` como válido.
- Calcular preço final = (preço - desconto) + frete.
- Se dois cupons, escolher o **menor preço final** (não o maior % cegamente).
