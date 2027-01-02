# Entrega final: checklist, pitch e demo

**Estado:** Rascunho · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2027-01-01

Serve para fechar a entrega de 2027-01-03 (EV-09, #79): o que submeter, o que dizer no pitch e o que mostrar na demo.

## Checklist da submissão

Os 13 itens da secção 12 do enunciado, com o estado a 2027-01-01, às 23h. «Na `main`» quer dizer que já lá está; o resto depende do PR ou da issue indicada.

| # | Item | Onde | O que falta | Quem |
|---:|---|---|---|---|
| 1 | Código-fonte | [Repositório](https://github.com/Zineira/LABDSOF_A_G10), público | Nada: os docentes abrem-no sem convite | — |
| 2 | Versão final | [Notas da v1.0.0](../releases/v1.0.0.md) | Criar a tag `v1.0.0` depois do último merge e rever as notas: as fotos e a auditoria saem de «O que fica de fora» se o #306 e o #305 entrarem (#153) | Francisco |
| 3 | Instruções de deploy | [Como correr](../getting-started.md) e [servidor de demo](../sprint-b/11-deploy-no-servidor-de-demo.md) | Fechar a #154 | Leonardo |
| 4 | Arquitetura | [Arquitetura](../sprint-a/05-architecture-and-technology.md), [domínio](../sprint-a/04-domain-model.md) e [ADRs](../adr/README.md) | Merge do #307, com a evolução da arquitetura | Nuno |
| 5 | Produto e requisitos | [Visão](../sprint-a/01-product-vision.md), [jornadas](../sprint-a/03-user-journeys.md), [NFRs](../sprint-a/08-nfrs.md) e [backlog](../sprint-a/09-product-backlog.md) | Acrescentar ao backlog o resultado do Sprint C | Henrique |
| 6 | API | [Contratos OpenAPI e eventos](../../code/contracts/README.md) | Nada | — |
| 7 | Testes e qualidade | [Plano de testes](../sprint-b/07-plano-de-testes.md), [desempenho](../sprint-b/09-desempenho-e-escalabilidade.md) e [acessibilidade](acessibilidade.md) | Merge do #317 (carga), testes da web (#251) e resultados da usabilidade (#73) | Francisco, Henrique e Lourenço |
| 8 | Avaliação da IA | Relatório escrito, ainda sem PR (#72) | Abrir o PR, rever e decidir o limiar | Henrique |
| 9 | Segurança e privacidade | [Segurança e privacidade](../sprint-a/12-security-and-privacy.md) | Nada: está na `main` | — |
| 10 | Dashboard | [Logs, métricas e dashboard](../sprint-b/10-logs-health-checks-e-metricas.md#dashboard) | Nada: está na `main` | — |
| 11 | Roadmap | Escrito, ainda sem PR (#158) | Abrir o PR e rever | Henrique |
| 12 | Apresentação final | [Pitch](#pitch) e [demo](#demo) | Fazer os slides e ensaiar | Todos |
| 13 | Contribuição individual | Sem documento (#159) | Cada pessoa escreve a sua | Todos; Leonardo coordena |

**O que não corre no ambiente de avaliação** tem de estar explicado, como pede a secção 12: login do ISEP, emails reais, catálogo de espaços real e horário do servidor de demo. Está no documento de limitações do #307.

### Ordem para fechar

1. Até dia 2: abrir os PRs que faltam e fazer merge dos aprovados.
2. Dia 3, de manhã: último merge, smoke test em produção e correr as notas da versão do início ao fim numa máquina limpa.
3. Dia 3, à tarde: tag `v1.0.0`, submissão e fecho do board.

Um PR que não esteja revisto na manhã do dia 3 fica de fora e passa para as limitações.

## Pitch

A pergunta da review final é: **o produto é credível e o sistema é sustentável o suficiente para investir mais?**

O tempo de apresentação não está no enunciado. Os tempos abaixo são uma proposta de 10 minutos, sem contar a demo.

| Min. | Parte | Quem | Mensagem | Evidência |
|---:|---|---|---|---|
| 1 | Problema | Henrique | No ISEP os objetos ficam guardados sem registo, e quem perdeu tem de ir perguntar. Dos 19 inquiridos que perderam algo, 10 não o recuperaram | [Inquérito](../research/README.md#inquéritos), [chamada ao Bloco B](../research/entrevista-c1-bloco-b.md) |
| 1,5 | Produto | Lourenço | A pessoa descreve o que perdeu, a IA sugere, o vigilante decide e a entrega é no balcão. Ninguém vê o inventário online | [Jornadas](../sprint-a/03-user-journeys.md), [ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md) |
| 1,5 | Arquitetura | Nuno | Dois componentes ligados por eventos: se um falhar, o outro continua | [Arquitetura](../sprint-a/05-architecture-and-technology.md) |
| 2 | IA | Henrique | A IA não encontra mais pares do que as regras: tira sugestões falsas. Medimos, e dizemos onde falha | Relatório da #72 |
| 1,5 | Operação | Leonardo | Deploy automático com rollback, dashboard e prazos de retenção | [Servidor de demo](../sprint-b/11-deploy-no-servidor-de-demo.md) |
| 1,5 | Segurança e desempenho | Francisco | O que está mitigado, o que fica aberto e até onde o sistema aguenta | [Segurança](../sprint-a/12-security-and-privacy.md), #317 |
| 1 | Pedido | Henrique | Um piloto num só balcão, antes de mais código | Roadmap da #158 |

### Resposta à pergunta

**Credível: sim, para um piloto.** A jornada funciona do registo à entrega, mas nenhum balcão a usou e a adoção está por provar. Por isso o investimento que pedimos é um piloto, e não a expansão ao campus.

**Sustentável: sim, à escala de um balcão.** O custo estimado é de 9 a 10 € por mês ([custos](../sprint-a/07-operating-costs.md)). O limite conhecido é o modelo de IA no processador, sem GPU: com vários utilizadores ao mesmo tempo, as respostas passam a ser dadas pelas regras.

### Perguntas difíceis

| Pergunta | Resposta |
|---|---|
| Para que serve a IA, se as regras encontram os mesmos pares? | Com quase o mesmo recall, as sugestões falsas passam de 99 para 39 (limiares de 0,75 nas regras e 0,95 na IA, dataset sintético). Cada sugestão falsa é tempo do vigilante |
| Falaram com quem guarda os objetos? | Só numa chamada ao Bloco B. A segunda não se fez (#109). É o maior risco, e por isso o piloto é o primeiro passo |
| E se alguém reclamar um objeto que não é seu? | O inventário nunca aparece online, o aviso não tem detalhes e a posse confirma-se no balcão |
| Podia abrir amanhã? | Não. Faltam o login do ISEP, um fornecedor de email e a autorização de proteção de dados |
| Porque não usam um modelo externo, mais rápido? | Os textos das pessoas saíam do servidor ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)) |

Cada pessoa tem também de saber explicar o projeto todo, e não só a sua parte (secção 10 do enunciado): visão, jornadas, arquitetura, decisões, segurança, avaliação da IA e operação.

## Demo

Em produção, com a credencial partilhada. Antes de começar: confirmar que o servidor está ligado, aquecer o modelo ([como](../sprint-b/13-app-sem-ia.md#antes-de-começar)) e ter a app a correr num portátil, para o caso de a rede falhar.

| # | O que se mostra | Quem | Se falhar |
|---:|---|---|---|
| 1 | Registar uma perda no assistente, numa frase | Lourenço | Usar o formulário |
| 2 | Registar o objeto na portaria | Nuno | Usar um objeto já registado |
| 3 | A sugestão com a explicação, e o vigilante a validar | Henrique | Ter uma sugestão já preparada |
| 4 | O aviso ao dono, sem detalhes do objeto | Francisco | Mostrar na aplicação em vez do email |
| 5 | Confirmar a posse e entregar no balcão | Leonardo | — |
| 6 | Parar a IA e repetir: a sugestão aparece «sem IA» | Francisco | Mostrar no portátil ([guião](../sprint-b/13-app-sem-ia.md)) |
| 7 | O dashboard com o que acabou de acontecer | Leonardo | Mostrar no portátil |

Enquanto a sugestão do passo 3 é calculada, mostra-se a comparação entre a IA e as regras.

## Por confirmar

- Hora e forma da submissão, e tempo de apresentação: ver no Moodle.
- Quem apresenta cada parte: a divisão acima segue as fatias e é uma proposta.
- O feedback da review do Sprint B (#152), que pode mudar o pitch.
