# ADR-008: Docker Compose e GitHub Actions

**Estado:** Aceite (implementado no Sprint B: CI EN-02, deploy contínuo EN-03) · **Data:** 2026-10-31 · **Decidido por:** Equipa (walking skeleton, 30/10; estado fechado a 2026-11-01)

## Contexto

O enunciado (8.4, 8.5) pede containers, builds reproduzíveis, configuração por ambiente, segredos fora do repositório, deploy automático quando possível, rollback documentado e um pipeline com build, testes, análise estática, verificação de dependências e imagens. O repositório está no GitHub. A escala é a de um campus.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| **Docker Compose** | Simples; o mesmo ficheiro em desenvolvimento e na demonstração; já usado no skeleton | Sem auto-escalamento nem alta disponibilidade |
| Kubernetes | Escalamento, self-healing | Complexidade sem ganho nesta escala |
| PaaS (Render, Railway…) | Pouca operação | O Ollama precisa de vários GB de RAM e disco, o que sai dos planos gratuitos |
| **CI em GitHub Actions** | Integrado com o repositório e o Project; já existe | Minutos limitados em repositórios privados |

## Decisão

- **Containers:** Docker Compose em `code/docker-compose.yml`, com a web, a API, o worker, o PostgreSQL, o Ollama e os serviços de arranque (`migrate`, `ollama-pull`). Só a web fica exposta; o resto só na máquina ou na rede interna.
- **CI** (já existe): em cada PR e push para a `main`, lint, build, testes unitários e de integração, construção das imagens e smoke test com Docker Compose (sem o Ollama).
- **Sprint B:** verificação de dependências (EN-02) e deploy automático da `main` num ambiente acessível (EN-03), com as imagens marcadas com o commit.
- **Alojamento:** um único servidor virtual com 8 GB de RAM (referência: Hetzner CX33, cerca de 9 € por mês, ver [custos de operação](../sprint-a/07-operating-costs.md)), com todos os containers. A demonstração do Sprint B corre numa VM da Azure for Students com 8 GB, paga pelo crédito de estudante, com um proxy Caddy para o HTTPS ([deploy](../sprint-b/11-deploy-no-servidor-de-demo.md)).
- **Configuração** por variáveis de ambiente; segredos no `.env`, fora do git.
- **Rollback:** voltar à imagem do commit anterior e reiniciar o serviço; migrações só aditivas dentro de um sprint.

## Consequências

- Um só servidor: se a máquina cair, o serviço para. Não definimos um alvo de disponibilidade, o que é aceitável para um protótipo num campus; a reposição a partir do backup diário segue o NFR-09 (≤ 1 h).
- O ambiente de deploy precisa de cerca de 11 GB de disco e 2,5 GB de RAM livre para o Ollama ([ADR-001](ADR-001-modelo-de-linguagem-local.md)).
