# deal-agent Specification

## Purpose

Orquestra um agente de deals PricePilot com estado persistido, tools e pausa HITL para aprovações de desconto acima do threshold.

## Requirements

### Requirement: Stateful deal workflow
O sistema MUST executar um grafo agentic com estado compartilhado cobrindo pelo menos: pergunta, hits de retrieval, resultados de tools, flag de aprovação e resposta final.

#### Scenario: Happy path without HITL
- **WHEN** o agente processa uma pergunta de menor preço sem solicitar desconto acima do threshold
- **THEN** MUST retornar resposta final sem `__interrupt__` e com pelo menos um resultado de tool de lookup ou compare

### Requirement: HITL interrupt on discount threshold
Quando a tool de aprovação de desconto indicar valor acima do threshold configurado, o grafo MUST pausar via interrupt e MUST permitir resume com decisão humana (`approved` true/false) no mesmo `thread_id`.

#### Scenario: Pause then approve
- **WHEN** um desconto acima do threshold é solicitado
- **THEN** a primeira invocação MUST expor interrupt de aprovação e a invocação de resume com `approved: true` MUST completar o fluxo

### Requirement: Checkpointed threads
O agente MUST usar checkpointer em memória (MVP) e exigir `thread_id` para runs que possam pausar/resumir.

#### Scenario: Resume requires same thread
- **WHEN** um run é pausado e o cliente resume com o mesmo `thread_id`
- **THEN** o estado checkpointado MUST ser restaurado e o fluxo continuar
