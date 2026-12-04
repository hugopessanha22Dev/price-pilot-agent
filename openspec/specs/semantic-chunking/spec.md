# semantic-chunking Specification

## Purpose

Define chunking estrutural de documentos markdown do corpus PricePilot para preservar tabelas e seções de heading como unidades de retrieval coerentes.

## Requirements

### Requirement: Heading-aware semantic units
O chunker MUST dividir markdown em unidades alinhadas a headings (`#`–`###`) e MUST NÃO fundir seções de heading distintos quando cada uma couber no limite configurado.

#### Scenario: Two headings become two chunks
- **WHEN** o texto contém `# A` com corpo curto e `# B` com corpo curto
- **THEN** o resultado MUST conter pelo menos dois chunks, cada um associado à respectiva seção

### Requirement: Table integrity
O chunker MUST manter tabelas markdown (blocos com linhas `|`) em um único chunk quando o tamanho total da tabela for menor ou igual ao limite; se exceder, MUST partir em fronteiras de linha da tabela sem misturar com parágrafos adjacentes não-tabela no mesmo pedaço além do necessário.

#### Scenario: Small price table stays whole
- **WHEN** uma tabela de ofertas cabe no `maxChars`
- **THEN** todas as linhas da tabela MUST aparecer no mesmo chunk
