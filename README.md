# Lost&Found

Plataforma de achados e perdidos para o campus do ISEP: a IA sugere correspondências entre objetos perdidos e encontrados, e as pessoas decidem.

Projeto da UC **LABDSOF 2026/27** (Laboratório de Desenvolvimento de Software), ISEP · Turma A · Grupo 10

> **Estado:** fim do Sprint B (review a 6 de dezembro de 2026). A jornada principal corre de ponta a ponta: o membro regista a perda pelo assistente ou pelo formulário, o vigilante regista o objeto, a correspondência sugere o par (com IA ou por regras), o vigilante valida, o dono é avisado sem detalhes do objeto e a posse confirma-se no balcão antes da entrega. O que foi feito e o que passa para o Sprint C está no [backlog](docs/sprint-a/09-product-backlog.md); a correspondência com o enunciado está em [docs/](docs/README.md). Servidor de demonstração: <https://158-158-40-41.sslip.io>.

## Como correr

```bash
cd code
cp .env.example .env   # e mudar a password
docker compose up --build
```

A aplicação fica em <http://localhost:3000> e o assistente em <http://localhost:3000/chat>. Da primeira vez, também se descarrega a imagem do Ollama e o modelo de linguagem (ocupam cerca de 11 GB em disco). A instalação, o modo de desenvolvimento, os testes e os problemas comuns estão no guia [Como correr o projeto](docs/getting-started.md).

## Estrutura do repositório

| Pasta | Conteúdo |
|---|---|
| [`code/`](code/) | Código: as aplicações (`apps/web`, `apps/api` e `apps/worker`), o workspace pnpm e o Docker Compose |
| [`docs/`](docs/README.md) | Documentação |
| [`.github/`](.github/) | Pipeline de CI |

## Equipa

| Nome | Número | Papel Scrum | Área principal | Área secundária |
|---|---|---|---|---|
| Lourenço Mendes | 1201270 | Developer | Research com utilizadores | Riscos e custos de operação |
| Henrique Dias | 1201816 | Product Owner | Produto e documentação | IA responsável |
| Nuno Oliveira | 1210939 | Developer | Arquitetura e modelo de domínio | Requisitos não funcionais |
| Leonardo Gomes | 1211239 | Scrum Master | Visão do produto, personas e jornadas | Análise de mercado |
| Francisco Leal | 1220971 | Developer | Plataforma e DevOps | Segurança e privacidade |

Todos os membros fazem também QA: cada PR é revisto por outro membro.

## Calendário

| Sprint | Entrega |
|---|---|
| Sprint A | 1 de novembro de 2026 |
| Sprint B | 6 de dezembro de 2026 |
| Sprint C | 3 de janeiro de 2027 |

## Documentação

Toda a documentação está em [`docs/`](docs/README.md).

**Sprint A — Proposta de solução**

1. [Visão do produto](docs/sprint-a/01-product-vision.md)
2. [Personas e stakeholders](docs/sprint-a/02-personas.md)
3. [Jornadas do utilizador](docs/sprint-a/03-user-journeys.md)
4. [Modelo de domínio](docs/sprint-a/04-domain-model.md)
5. [Arquitetura e tecnologia](docs/sprint-a/05-architecture-and-technology.md)
6. [Pressupostos, riscos e dependências](docs/sprint-a/06-assumptions-and-dependencies.md)
7. [Estimativa de custos de operação](docs/sprint-a/07-operating-costs.md)
8. [Requisitos não funcionais](docs/sprint-a/08-nfrs.md)
9. [Product backlog](docs/sprint-a/09-product-backlog.md)
10. [Âmbito do Sprint B](docs/sprint-a/10-next-sprint-scope.md)
11. [IA responsável](docs/sprint-a/11-responsible-ai.md)
12. [Segurança e privacidade](docs/sprint-a/12-security-and-privacy.md)
13. [Walking skeleton](docs/sprint-a/13-walking-skeleton.md)

**Equipa e processo**

- [Equipa e responsabilidades](docs/governance/team.md)
- [Metodologia de trabalho](docs/governance/methodology.md)
- [Retrospetivas](docs/governance/retrospetivas.md)
- [Definition of Ready](docs/governance/definition-of-ready.md)
- [Definition of Done](docs/governance/definition-of-done.md)
- [Convenções de Git](docs/governance/git-workflow.md)

**Outros**

- [Investigação](docs/research/README.md)
- [Decisões de arquitetura (ADRs)](docs/adr/README.md)
- [Feedback do investidor](docs/feedback/investor-feedback.md)
- [Uso de IA](docs/ai-usage.md)

## Ferramentas

- **Código e documentação:** este repositório
- **Backlog e sprints:** [GitHub Project "Backlog"](https://github.com/users/Zineira/projects/3)
