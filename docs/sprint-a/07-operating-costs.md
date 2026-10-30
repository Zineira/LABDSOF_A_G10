# Estimativa de custos de operação

**Estado:** Rascunho · **Responsável:** Lourenço Mendes · **Última revisão:** 2026-10-30

## Pressupostos de utilização

Não há registo de quantos objetos são entregues no ISEP ([C1](../research/entrevista-c1-bloco-b.md), pergunta 5), por isso os volumes abaixo são uma suposição da equipa, a rever com os resultados do [inquérito](../research/inquerito-estudantes.md):

- [Hipótese] Cerca de 30 perdas registadas e 20 objetos encontrados por semana, num campus com mais de 7 000 estudantes.
- [Hipótese] Cerca de 2 000 pedidos ao modelo de linguagem por mês (conversa de registo e correspondência), com cerca de 1 500 tokens de entrada e 200 de saída cada.
- [Hipótese] Menos de 30 emails por dia (avisos de correspondência e de levantamento).
- Tudo corre num único servidor com containers: as aplicações, a base de dados, o broker e, na opção A, o modelo de linguagem.

## Custos mensais

Preços sem IVA, consultados a 2026-10-30.

Os fornecedores abaixo são uma referência para estimar a ordem de grandeza do custo, não decisões da equipa: o alojamento, o fornecedor de email e o modelo de linguagem ainda dependem de ADRs (ver [05](05-architecture-and-technology.md)). Só o PostgreSQL e o broker vêm da [avaliação de segurança](12-security-and-privacy.md), e o modelo local vem do ADR-001, ainda proposto.

| Item | Fornecedor / plano | Base de cálculo | Custo mensal | Fonte do preço |
|---|---|---|---|---|
| Alojamento | Hetzner Cloud CX33: 4 vCPU, 8 GB de RAM, 80 GB SSD, IPv4 incluído | Um servidor para todos os containers. São precisos 8 GB por causa do modelo local, que ocupa cerca de 2,5 GB ([ADR-001](../adr/), proposto) | 8,99 € | [1] |
| Base de dados | PostgreSQL em container, no mesmo servidor | Incluído no alojamento | 0 € | — |
| Message broker | Em container, no mesmo servidor | Incluído no alojamento | 0 € | — |
| LLM, opção A | `qwen2.5:3b` local no Ollama (proposta do ADR-001) | Sem custo por pedido; o custo está no alojamento | 0 € | [ADR-001](../adr/) |
| LLM, opção B | API externa: o modelo mais barato da OpenAI, a 0,10 $ por 1M tokens de entrada e 0,50 $ de saída | 3M tokens de entrada e 0,4M de saída por mês | ≈ 0,50 € | [2] |
| Email | Brevo, plano gratuito: 300 emails por dia | Menos de 30 por dia | 0 € | [3] |
| Domínio e certificados | Subdomínio do ISEP, ou domínio .pt; certificados Let's Encrypt | O .pt custa 9,60 € + IVA por ano aos registrars; o preço final depende do registrar | 0 € a ≈ 1 € | [4] |
| Monitorização | Prometheus e Grafana no mesmo servidor, ou Grafana Cloud Free (14 dias de retenção) | Incluído no alojamento | 0 € | [5] |
| **Total** | | | **≈ 9 € a 10,50 € por mês** (≈ 11 € a 13 € com IVA a 23%) | |

Na opção B, sem modelo local, um servidor CX23 (2 vCPU, 4 GB de RAM, 5,99 €) deve chegar, e o total desce para cerca de 7 € por mês sem IVA.

## Como escala

- **Mais utilizadores:** na opção A, o limite é o processador. Sem GPU, a latência do modelo sobe com pedidos em simultâneo ([R4](06-assumptions-and-dependencies.md#riscos), a medir em EV-06), e o passo seguinte é o CX43 (8 vCPU, 16 GB, 16,49 €). Na opção B, o custo do LLM cresce com o número de pedidos, mas continua em cêntimos por mês para o volume de um campus.
- **Mais emails:** acima de 300 por dia, é preciso um plano pago do fornecedor de email.
- **Mais campus:** um servidor por instituição, ou uma instalação partilhada com separação dos dados por instituição. O custo cresce de forma aproximadamente linear com o número de servidores.

## Limitações da estimativa

- Os volumes são suposições: não há registos dos objetos entregues no ISEP. Rever com os resultados do inquérito e com dados da portaria.
- O ADR do alojamento ainda não existe, e o ADR-001, do modelo de linguagem, está só proposto. A escolha entre as opções A e B muda o servidor necessário.
- Na consulta, a página da Hetzner indicava estes planos como temporariamente indisponíveis.
- A conversão de dólares para euros é aproximada.
- Não inclui backups pagos, o tempo de manutenção e suporte da equipa, nem custos de desenvolvimento.

## Fontes (consultadas a 2026-10-30)

1. [Hetzner — Cost-optimized cloud servers](https://www.hetzner.com/cloud/cost-optimized/) e [Hetzner Docs — Price adjustment 15 June 2026](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) (fornecedor)
2. [OpenAI — API pricing](https://developers.openai.com/api/docs/pricing) (fornecedor)
3. [Brevo — Free SMTP server](https://www.brevo.com/free-smtp-server/) (fornecedor)
4. [.PT — Domain prices](https://www.pt.pt/en/domain/domain-prices/) (oficial)
5. [Grafana Cloud — Free tier](https://grafana.com/products/cloud/free-tier) (fornecedor)
