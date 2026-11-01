# ADR-009: Membros sem acesso a objetos encontrados e confirmação de posse no balcão

**Estado:** Aceite · **Data:** 2026-10-31 · **Decidido por:** Equipa, em resposta ao FB-01 ([investor-feedback.md](../feedback/investor-feedback.md), [12](../sprint-a/12-security-and-privacy.md))

## Contexto

No FB-01 (2026-10-12), os docentes pediram para rever a segurança do workflow, por exemplo contra bots que conseguem ver pedidos. A primeira versão do backlog tinha sugestões visíveis ao dono, perguntas de verificação na aplicação (US-20) e um catálogo de encontrados com informação reduzida (US-22). Isso deixava um bot ou uma conta falsa recolher o inventário e preparar reclamações falsas (T-02, T-19). O Bloco B já confirma o dono com perguntas sobre o objeto (C1).

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| Catálogo público com fotos | Quem perdeu procura sozinho | Expõe o inventário e os detalhes; é o problema dos grupos de alunos |
| Catálogo reduzido + perguntas de verificação online | Menos idas ao balcão | Um bot vê o que existe e tenta adivinhar respostas; os detalhes privados ou perguntas geradas a partir deles ficam expostos |
| **Membros nunca veem objetos encontrados; aviso sem detalhes; confirmação presencial** | Nada do inventário sai online; apoia a prática atual do balcão; a decisão fica com uma pessoa | O membro tem de ir ao balcão; mais trabalho para o vigilante |

## Decisão

- Os membros nunca veem objetos encontrados: sem catálogo, sem sugestões e sem detalhes nos avisos (US-22 passa a Won't).
- O assistente recolhe a descrição da perda, não tem acesso ao inventário e nunca diz se há correspondência.
- Só o vigilante vê as sugestões e decide se avisa o dono.
- No balcão, o vigilante confirma a posse com perguntas sobre os detalhes privados e confirma a identidade antes de entregar.

## Consequências

- O modelo de domínio troca a "reclamação" por uma **confirmação no balcão** ([04](../sprint-a/04-domain-model.md)).
- A IA nunca recebe detalhes privados (US-15), o que simplifica a avaliação de riscos da IA.
- Custo para o utilizador: uma ida ao balcão, que hoje já é obrigatória. A métrica de idas desnecessárias deve ser acompanhada (pedidos de detalhe, US-33).
