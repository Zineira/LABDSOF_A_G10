# ADR-003: Aplicação web em Next.js e backend em NestJS, tudo em TypeScript

**Estado:** Aceite · **Data:** 2026-10-31 · **Decidido por:** Equipa (Discord, 28/10: web app e TypeScript; walking skeleton de 30/10: Next.js e NestJS)

## Contexto

Os membros usam sobretudo o telemóvel; os vigilantes usam um computador no balcão. A ideia é integrar com a autenticação do ISEP, por isso uma aplicação web chega. A equipa preferiu JavaScript/TypeScript. A [avaliação de segurança](../sprint-a/12-security-and-privacy.md) pede que o browser nunca fale diretamente com a API.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| App móvel nativa ou cross-platform | Melhor integração com o telemóvel | Lojas de apps, dois alvos, e o vigilante precisaria na mesma de uma versão web |
| SPA em React (Vite) a chamar a API diretamente | Simples | O browser fala com a API; o token fica exposto no cliente |
| **Next.js (App Router) com server actions** | Só o servidor Next.js chama a API; responsiva; um só código para membros e vigilantes | Mais conceitos (componentes de servidor e de cliente) |
| Backend em Java/Spring ou .NET | Conhecidos de outras UCs | Duas linguagens no projeto |
| **Backend em NestJS** | TypeScript em todo o lado; módulos que encaixam nos bounded contexts; validação (`class-validator`) e OpenAPI | Mais estrutura do que Express |

## Decisão

- **Cliente:** aplicação web responsiva em **Next.js 16** (React 19). O servidor Next.js é o único a chamar a API.
- **Backend:** **NestJS 12** na API e no worker.
- **Monorepo** com pnpm em `code/`, Node.js 24.

## Consequências

- Tipos partilháveis entre a web, a API e o worker (contratos da API e dos eventos, EN-07).
- Uma app nativa e as notificações push ficam fora do âmbito; o aviso é por email (US-17).
