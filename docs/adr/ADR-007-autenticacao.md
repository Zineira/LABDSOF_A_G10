# ADR-007: Login simulado preparado para o SSO do ISEP

**Estado:** Proposto (para o Sprint B, US-01) · **Data:** 2026-10-31 · **Decidido por:** por decidir pela equipa (proposto por Nuno Oliveira)

## Contexto

A ideia do produto é usar a autenticação do ISEP, mas não temos acesso a ela. O enunciado aceita autenticação simulada no MVP (6.6) mas proíbe desligar controlos de segurança para simplificar a demonstração (11). São precisos três papéis (membro, vigilante, administrador) com permissões aplicadas na API (US-01, US-02). A [avaliação de segurança](../sprint-a/12-security-and-privacy.md) (T-11) pede que o login simulado só fique ativo com uma flag de desenvolvimento ou demonstração.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| Keycloak como fornecedor OIDC local | Mesmo protocolo que um SSO real | Mais um container pesado, numa stack que já tem o Ollama (cerca de 11 GB) |
| **Login simulado na API, ativo só com flag** (escolher um utilizador de teste; a API emite um token com o papel) | Simples e leve; o resto do sistema já usa o token e os papéis como com o SSO | Não exercita o fluxo OIDC real |
| Contas próprias com password | Independente do ISEP | Guardar passwords é risco desnecessário e contraria a ideia do produto |

## Decisão

**Login simulado na API**, ativo só com a variável `MOCK_LOGIN_ENABLED`. Mostra utilizadores de teste por papel; a API emite um token assinado com o identificador e o papel, guardado num cookie `HttpOnly`, `Secure` e `SameSite` pelo servidor Next.js. Toda a autorização é feita na API, por endpoint, negada por omissão.

A troca pelo SSO do ISEP é feita só no módulo de autenticação: validar o token do SSO (OIDC) em vez do token simulado e mapear os papéis.

## Consequências

- A autorização por papel funciona igual com o login simulado (testes de integração por papel, NFR-01).
- Risco aceite no MVP: se a flag ficar ativa em produção, qualquer pessoa entra com qualquer papel (T-11). O deploy de produção não define a flag e o arranque regista um aviso quando ela está ativa.
