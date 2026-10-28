# Âmbito do próximo sprint

**Estado:** Rascunho · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2026-10-28

> O Moodle pede o "High level Scope of Sprint 1". Confirmar com o docente se se refere ao Sprint B.

## Objetivo do sprint

Um membro da comunidade recupera um objeto perdido através do produto, de ponta a ponta e num ambiente em produção: regista a perda, o vigilante regista o objeto encontrado, o sistema sugere a correspondência (com IA ou, se esta falhar, por regras), o dono é notificado, reclama respondendo a perguntas de verificação e levanta o objeto na portaria.

## Âmbito

Detalhe e critérios de aceitação em [09-product-backlog.md](09-product-backlog.md).

| Épico | Histórias incluídas | Pontos | Área | Responsável |
|---|---|---|---|---|
| EP-01 Identidade e acessos | US-01, US-02 | 6 | BE |  |
| EP-02 Registo de perdas | US-05, US-06 | 8 | FE, BE |  |
| EP-03 Objetos encontrados e custódia | US-08 | 5 | FE, BE |  |
| EP-04 Correspondência assistida por IA | US-11 (Should), US-12, US-13, US-15 | 21 | IA |  |
| EP-05 Notificações | US-17 | 5 | BE, OPS |  |
| EP-06 Reclamação e verificação de posse | US-20, US-21 | 8 | BE, FE |  |
| EP-07 Entrega e retenção | US-24 | 3 | BE |  |
| EP-08 Gestão da portaria | US-26 | 3 | FE |  |
| EP-10 Integração com o catálogo de espaços | US-30 | 5 | BE |  |
| EP-11 Plataforma e operação | EN-02 a EN-09 | 28 | OPS |  |
| EP-12 Avaliação e entrega final | EV-01, EV-10 | 6 | IA, todas |  |
| **Total** | | **98** | | |

Cobertura dos entregáveis do Sprint 2 no enunciado (7.2.2):

| Entregável | Itens |
|---|---|
| Aplicação cliente funcional | US-05, US-06, US-08, US-21, US-26 |
| Autenticação e autorização | US-01, US-02 |
| Armazenamento persistente | US-05, US-08, US-21, US-24 |
| Contratos de API documentados | EN-07 |
| Dois componentes de backend | Serviço de casos e worker de correspondência (a confirmar no ADR de fronteiras) |
| Workflow assíncrono | US-12, US-17, EN-04 |
| Integração externa | US-30 (e o fornecedor de email em US-17) |
| Primeira versão da IA | US-11, US-12 |
| Baseline ou fallback sem IA | US-13 |
| Testes unitários, de integração e E2E | EN-09, EV-10 e critérios de cada história |
| CI/CD | EN-02, EN-03 |
| Logs, health checks e métricas | EN-05, EN-06 |
| Demonstração de uma falha | EN-08 |
| Backlog e arquitetura atualizados | Revisão no fim do sprint |

## Fora do âmbito deste sprint

- Catálogo de encontrados, limite de tentativas e auditoria (US-22, US-23, US-03): passam para o Sprint C como reforço do FB-01. No Sprint B o FB-01 já é tratado com autenticação obrigatória, detalhes privados só para o vigilante e perguntas de verificação.
- Retenção automática, participação, indicadores e dashboard operacional (US-25, US-28, US-29, US-27, EN-10).
- Comunicação de objetos por quem os encontrou (US-09): no Sprint B só o vigilante regista objetos.

## Riscos

| Risco | Mitigação |
|---|---|
| 98 pontos podem exceder a capacidade real (a velocidade ainda não é conhecida) | Medir a velocidade a meio do sprint; sai primeiro US-11, depois simplificam-se US-26 e US-08 |
| Fornecedor de IA lento, caro ou indisponível | US-13 implementado cedo, para que a jornada nunca dependa da IA |
| Broker e workflow assíncrono novos para a equipa | EN-04 no início do sprint, antes de US-12 e US-17 |
| Integração e deploy deixados para o fim | EN-02 e EN-03 na primeira semana; cada história entra já com deploy |
