# RAG vs Long-context vs LoRA/QLoRA

One-pager para entrevistas (eixo amarelo). Completar com exemplos do PricePilot.

## Resumo

| Abordagem | Melhor quando | Frescor | Custo | Privacidade |
|-----------|---------------|---------|-------|-------------|
| RAG | knowledge muda, precisa citação | alto (reindex) | médio | docs ficam no seu DB |
| Long-context | corpus pequeno cabe na janela | depende do prompt | alto em tokens | sobe tudo no contexto |
| LoRA/QLoRA | estilo/formatos estáveis, domínio fixo | baixo (retrain) | treino + serve | dados no treino |

## No PricePilot
- Preços mudam → **RAG primeiro**
- Lista inteira cabe? talvez long-context para 1 price sheet, não para multi-workspace
- LoRA só se precisar de tom/format de quote estável depois do retrieval

## Trade-off de 30s
"Pricing muda toda semana; eu indexo e cito a lista vigente. Fine-tune não resolve frescor; long-context explode custo com battlecards + políticas."
