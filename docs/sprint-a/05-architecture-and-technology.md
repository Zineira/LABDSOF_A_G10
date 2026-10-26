# Arquitetura e tecnologia

**Estado:** Por preencher · **Responsável:** · **Última revisão:**

## Contexto do sistema

<!-- A preencher: atores e sistemas externos à volta do produto (C4 nível 1). -->

## Containers e componentes

<!-- A preencher: diagrama (C4 nível 2) e descrição. -->

| Componente | Responsabilidade | Dados que detém | Comunica com |
|---|---|---|---|
|  |  |  |  |
|  |  |  |  |

### Fronteiras

> O enunciado (6.2) pede pelo menos dois componentes de backend com deploy independente, ou um monólito modular com justificação convincente e fronteiras explícitas.

<!-- A preencher: porque estas fronteiras, acoplamento e coesão, implicações no deploy. ADR: -->

## Comunicação

| Evento / chamada | Produtor | Consumidor | Síncrono ou assíncrono |
|---|---|---|---|
|  |  |  |  |

## API (esboço)

| Método | Endpoint | Componente | Descrição | Quem pode chamar |
|---|---|---|---|---|
|  |  |  |  |  |
|  |  |  |  |  |

## Workflow assíncrono

<!-- A preencher: que workflow, porque é assíncrono e que passos tem. -->

| Situação | Tratamento |
|---|---|
| Falha temporária (retries) |  |
| Evento duplicado |  |
| Mensagem inválida ou que falha sempre |  |
| Consistência eventual (o que o utilizador vê entretanto) |  |

## Integrações externas

| Sistema | Real ou simulado | Para que serve | Se estiver indisponível | Se os dados vierem atrasados, incompletos ou inválidos |
|---|---|---|---|---|
|  |  |  |  |  |

## Tecnologia

| Camada | Escolha | Justificação | ADR |
|---|---|---|---|
| Frontend |  |  |  |
| Backend |  |  |  |
| Base de dados |  |  |  |
| Message broker |  |  |  |
| LLM |  |  |  |
| CI/CD |  |  |  |
| Deployment |  |  |  |

## Deployment

<!-- A preencher: diagrama de deployment (containers, ambiente, rede). -->

| Container | Imagem / origem | Ambiente | Configuração e segredos |
|---|---|---|---|
|  |  |  |  |
|  |  |  |  |

## Modo degradado

<!-- A preencher: o que continua a funcionar quando um componente falha. -->
