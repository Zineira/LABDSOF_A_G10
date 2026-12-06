# Âmbito do Sprint B (1.º de desenvolvimento; Sprint 2 no enunciado)

**Estado:** Concluído · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2026-12-06

> **Fecho (2026-12-06).** Este é o plano feito no Sprint A. Na reestimativa de 2026-12-01 o sprint passou a 145 pontos ([01-reestimativa-do-sprint.md](../sprint-b/01-reestimativa-do-sprint.md)), com novos itens de integração (EN-12 a EN-16). O que foi feito, a velocidade e o que passa para o Sprint C estão em [Resultado do Sprint B](09-product-backlog.md#resultado-do-sprint-b).

## Objetivo do sprint

Um membro da comunidade recupera um objeto perdido através do produto, de ponta a ponta e num ambiente em produção: descreve a perda ao assistente, o vigilante regista o objeto encontrado, o sistema sugere a correspondência ao vigilante (com IA ou, se esta falhar, por regras), o vigilante valida-a, o dono recebe um aviso sem detalhes do objeto, o vigilante confirma a posse no balcão e entrega o objeto.

## Âmbito

Detalhe e critérios de aceitação em [09-product-backlog.md](09-product-backlog.md).

Cada fatia vertical é feita de ponta a ponta (interface, API, dados, testes) por uma só pessoa. As regras para evitar dependências entre fatias estão em [09-product-backlog.md](09-product-backlog.md#divisão-por-fatias-verticais).

| Fatia | Itens | Pontos | Responsável |
|---|---|---|---|
| F1 Perdas e acompanhamento | US-05, US-06, US-30, US-31, EN-07, EN-09 | 20 | Lourenço Mendes |
| F2 Portaria e identidade | US-01, US-02, US-08, US-26, US-32, EN-05, EV-10 | 22 | Nuno Oliveira |
| F3 Confirmação e entrega | US-20, US-21, US-24, EN-03, EN-06 | 17 | Leonardo Gomes |
| F4 Correspondência e IA | US-11 (Should), US-12, US-13, US-14, US-15, EN-08 | 25 | Henrique Dias |
| F5 Notificações e plataforma | US-17, EN-02, EN-04, EV-01 | 18 | Francisco Leal |
| **Total** | | **102** (145 depois da reestimativa) | |

**1.º dia do sprint:** cada fatia publica os contratos que expõe (OpenAPI e eventos `LostItemReported`, `FoundItemRegistered`, `MatchSuggested`, `SuggestionValidated`, `ClaimDecided`) e começa a trabalhar com stubs dos contratos das outras.

Cobertura dos entregáveis do Sprint 2 no enunciado (7.2.2):

| Entregável | Itens |
|---|---|
| Aplicação cliente funcional | US-05, US-06, US-08, US-20, US-21, US-26, US-31 |
| Autenticação e autorização | US-01, US-02 |
| Armazenamento persistente | US-05, US-08, US-21, US-24 |
| Contratos de API documentados | EN-07 |
| Dois componentes de backend | Serviço de casos e worker (assistente e correspondência); o walking skeleton já tem a API e o worker. Decidido no [ADR-002](../adr/ADR-002-fronteiras-do-backend.md) |
| Workflow assíncrono | US-12, US-14, US-17, EN-04 |
| Integração externa | US-30 (e o fornecedor de email em US-17) |
| Primeira versão da IA | US-05 (assistente), US-12 (pontuação com o modelo e explicação, US-12.2), US-15. A US-11 passa para o Sprint C |
| Baseline ou fallback sem IA | US-13 (correspondência por regras) e perguntas fixas no assistente (US-05) |
| Testes unitários, de integração e E2E | EV-10 e critérios de cada história (testes de integração e de contrato por história). A EN-09 (E2E da jornada) precisava do balcão completo e só entrou na `main` no dia da review (#241) |
| CI/CD | EN-02, EN-03 |
| Logs, health checks e métricas | EN-05, EN-06 |
| Demonstração de uma falha | EN-08 |
| Backlog e arquitetura atualizados | Revisão no fim do sprint (ver [Plano de review](#plano-de-review)) |

## Fora do âmbito deste sprint

- Limites contra abuso e auditoria (US-23, US-03): passam para o Sprint C como reforço do FB-01. No Sprint B o FB-01 já fica tratado pelo próprio fluxo: os membros nunca veem objetos encontrados, o assistente não tem acesso ao inventário, o aviso não tem detalhes e a posse é confirmada no balcão.
- Catálogo de encontrados e reclamação online (US-22): fora do âmbito do produto por decisão do FB-01.
- Retenção automática, participação, indicadores e dashboard operacional (US-25, US-28, US-29, US-27, EN-10).
- Comunicação de objetos por quem os encontrou (US-09): no Sprint B só o vigilante regista objetos.

## Plano de review

| | |
|---|---|
| **Data** | 2026-12-06, último dia do Sprint B |
| **Pergunta a responder** | A pergunta da review do Sprint B (secção 7.2 do enunciado): o produto já entrega valor observável aos utilizadores, e a equipa consegue fazer o deploy, monitorizá-lo e operá-lo? A demo mostra o valor; os logs, as métricas (EN-05, EN-06) e a demo de falha (EN-08) mostram a operação |
| **Demo** | A jornada principal de ponta a ponta no ambiente em produção: registar a perda pelo assistente, registar o objeto, validar a sugestão, receber o aviso, confirmar a posse e entregar. Depois, a mesma jornada com o modelo em baixo (EN-08), a correr por regras |
| **Quem apresenta** | Cada responsável apresenta a sua fatia, pela ordem da jornada (F1, F2, F4, F5, F3). O Product Owner abre com o objetivo do sprint e fecha com o que passa para o Sprint C |
| **Como avaliamos o resultado** | Objetivo do sprint cumprido ou não; pontos entregues face aos 150 planeados (145 da reestimativa, 4 dos bugs da integração e 1 da #247; velocidade); histórias que não cumprem a [Definition of Done](../governance/definition-of-done.md); falhas encontradas na demo |
| **O que sai da review** | Backlog e âmbito do Sprint C revistos, e o feedback dos docentes registado em [investor-feedback.md](../feedback/investor-feedback.md) |

## Riscos

| Risco | Mitigação |
|---|---|
| 102 pontos podem exceder a capacidade real (a velocidade ainda não é conhecida) | Medir a velocidade a meio do sprint; sai primeiro US-11, depois simplificam-se US-26 e US-08 |
| Modelo de IA lento, caro ou indisponível | US-13 implementado cedo e perguntas fixas no assistente, para que a jornada nunca dependa da IA |
| Broker e workflow assíncrono novos para a equipa | EN-04 no início do sprint; até lá, F4 e F5 trabalham com eventos simulados |
| Contratos mudam a meio e partem outras fatias | Contratos publicados no 1.º dia; qualquer alteração é avisada a quem consome e coberta por testes de contrato |
| Integração e deploy deixados para o fim | EN-02 e EN-03 na primeira semana; cada história entra já com deploy |
