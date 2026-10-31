# ADR-006: Simulador do catálogo de espaços do ISEP como integração externa

**Estado:** Proposto · **Data:** 2026-10-31 · **Decidido por:** por decidir pela equipa (proposto por Nuno Oliveira, a partir do EP-10 do backlog)

## Contexto

O enunciado (6.5) pede integração com pelo menos um sistema externo, ou um simulador realista, e que a aplicação trate dados indisponíveis, atrasados, incompletos ou inválidos. A correspondência por local só é fiável se os locais vierem de uma lista (edifício e sala) e não de texto livre (US-30). No skeleton o local é texto livre. Não temos acesso aos sistemas do ISEP.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| Sistema real de gestão de espaços do ISEP | Dados reais | Sem acesso |
| **Simulador do catálogo de espaços** (serviço HTTP próprio) | Dados realistas; contrato parecido com o real; permite simular falhas e dados inválidos na demonstração | Tem de ser construído |
| Lista fixa no código | Simples | Não é uma integração externa; não exercita falhas |
| Só o login como integração | Já é preciso | Também é simulado e pouco interessante para mostrar falhas de dados |

## Decisão

Um **simulador do catálogo de espaços**, num container próprio, com os edifícios e salas do campus e uma taxa configurável de falhas e de dados inválidos. A API guarda os espaços em **cache**:

- indisponível: usa a cache; sem cache, aceita texto livre e assinala-o;
- dados inválidos: descarta a entrada, regista nos logs e mantém a última versão válida.

O email (US-17) é uma integração secundária.

## Consequências

- Mais um cenário de falha para a demonstração do modo degradado (EN-08).
- O contrato do simulador fica documentado, para poder ser trocado pelo sistema real.
