# Acessibilidade e telemóvel

**Estado:** Em revisão · **Responsável:** Lourenço Mendes (F1) · **Última revisão:** 2026-12-30

Revisão das páginas do membro e do vigilante contra a WCAG 2.1 AA (NFR-05, EV-04, [#74](https://github.com/Zineira/LABDSOF_A_G10/issues/74)) e a sua adaptação ao telemóvel (US-38, [#231](https://github.com/Zineira/LABDSOF_A_G10/issues/231)).

**Resultado:** o axe não encontra erros em nenhuma das 16 páginas, a 1000 px e a 375 px, e a jornada principal faz-se só com o teclado. Isto não prova que o site cumpre toda a WCAG: o axe só deteta uma parte dos problemas, e falta testar com um leitor de ecrã (ver [Por verificar](#por-verificar)).

## Como verificámos

A 2026-12-30, com a api, o worker e a web a correr em local, no Chromium:

- **axe-core 4.14.1**, com as regras WCAG 2.1 A e AA e as boas práticas, em 16 páginas: entrar, início, assistente, as minhas perdas, registo, editar, notificações, aviso, onde entregar, inventário, registar objeto, objeto, sugestões, balcão, caso com aviso e caso sem aviso. Também nos estados que só aparecem ao usar o site: erro do formulário, resumo antes de registar, menu aberto, confirmação de cancelamento e posse aprovada.
- **Só com o teclado:** registar uma perda pelo formulário, editá-la e cancelá-la; escrever ao assistente; registar um objeto encontrado; rejeitar uma sugestão; aprovar a posse e registar a entrega.
- **Ecrãs estreitos:** todas as páginas a 375 px, e as do membro também a 320 px, que é o que a WCAG pede (1.4.10).
- **Contraste dos contornos**, calculado à mão, porque o axe só mede o do texto.

O axe já não dava erros antes das correções. Os problemas da tabela seguinte foram encontrados pelas verificações à mão.

## O que foi corrigido

| Problema | Critério | Correção |
|---|---|---|
| Quase todas as páginas tinham o título «Lost&Found ISEP» | 2.4.2 | Cada página tem o seu título |
| Não se podia saltar o cabeçalho com o teclado | 2.4.1 | Link «Saltar para o conteúdo», o primeiro da página |
| O foco perdia-se ao rever o formulário, ao cancelar uma perda, depois de uma decisão e quando o servidor recusava um envio | 2.4.3 | O foco passa para o que apareceu: o resumo, a pergunta, o resultado ou o erro |
| Depois de registar, editar ou cancelar uma perda, nada dizia que tinha corrido bem | 4.1.3 | Mensagem no topo do registo |
| O contorno dos campos quase não se via (contraste de 1,5:1) | 1.4.11 | Cor mais clara: 3,9:1 no mínimo, acima dos 3:1 pedidos |
| As horas da perda tinham as etiquetas «Entre» e «e», e o filtro de datas do inventário, «até» | 2.4.6 | Os leitores de ecrã leem «hora de início» e «hora de fim»; o filtro diz «Encontrado até» |
| O cabeçalho não mostrava em que página se está | — | O link da página atual fica realçado e anunciado |

No telemóvel (US-38):

- O cabeçalho cabe numa linha, com a marca e o botão «Menu». Antes tinha três, e até quatro para o vigilante.
- A caixa do assistente cresce com a conversa, em vez de ocupar o ecrã vazia. A 375×667, o título do formulário já se vê sem fazer scroll.
- A página inicial diz que se pode usar o assistente ou o formulário, com um link para este.

De caminho, corrigimos dois problemas de uso: um erro ao registar um objeto encontrado apagava tudo o que o vigilante tinha escrito, e o cabeçalho do vigilante ficava encavalitado no computador.

## Por verificar

Não conhecemos nenhum erro por corrigir, mas falta verificar:

- **Leitor de ecrã:** não testámos com o NVDA, o VoiceOver nem o TalkBack.
- **Telemóvel real e outros browsers:** só usámos o Chromium, com o ecrã reduzido.
- **Pessoas com deficiência:** nenhuma testou o site.
- **Fotos dos objetos (#126):** entram noutro PR, depois desta revisão. Falta ver o texto alternativo e o campo do ficheiro.
- **Registar um objeto em menos de 1 minuto (M4):** mede-se com pessoas (EV-03, [#73](https://github.com/Zineira/LABDSOF_A_G10/issues/73)).

No telemóvel, a tabela do inventário faz scroll para o lado dentro da sua caixa. A WCAG aceita-o em tabelas de dados (1.4.10), e o vigilante trabalha normalmente num computador.
