# Definition of Done

**Estado:** Aceite · **Última revisão:** 2026-12-02

Uma issue está concluída (*Done*) quando:

- [ ] Os critérios de aceitação estão cumpridos<br>
  *Porquê:* É o que o Product Owner aceita na review; o resto da lista garante a qualidade, este garante o valor.
- [ ] O PR tem `Closes #<issue>` e foi aprovado por outro membro da equipa (ver [Convenções de Git](git-workflow.md))<br>
  *Porquê:* Uma segunda pessoa apanha erros e incoerências, e o `Closes` mantém o board certo sem trabalho manual.
- [ ] O merge para a `main` foi feito<br>
  *Porquê:* Só o que está na `main` chega ao ambiente em produção e conta na review.
- [ ] Documentação: o estado no topo do documento está atualizado, os links funcionam e o conteúdo é coerente com os restantes documentos<br>
  *Porquê:* Os documentos citam-se uns aos outros; um documento desatualizado contradiz os outros e confunde quem o lê.
- [ ] Código: os testes passam e o CI está verde<br>
  *Porquê:* O CI já existe desde o walking skeleton; uma alteração que o parte bloqueia o trabalho dos outros.
- [ ] Código: a história traz os seus testes: unitários da lógica, de integração dos endpoints e consumidores que cria (na api, contra a base de dados, com `pnpm test:e2e`), incluindo os pedidos que têm de ser recusados (NFR-01), e de contrato quando expõe uma API ou publica um evento que outra fatia usa, ou usa os de outra fatia<br>
  *Porquê:* O CI só protege o que tem testes. Os pedidos recusados cobrem a NFR-01 e a T-07, e os testes de contrato apanham a mudança de um campo antes de partir a fatia que o usa.
- [ ] Código: as tabelas novas estão no ficheiro do schema da fatia, e os dados de que a história precisa estão no seed dessa fatia<br>
  *Porquê:* Cada fatia trabalha sem esperar pelas outras, e o seed da jornada (EN-16) junta os seeds das fatias para o desenvolvimento e a demo.
- [ ] Decisões relevantes ficaram registadas (ADR ou feedback, quando aplicável)<br>
  *Porquê:* Sem registo, a mesma decisão volta a ser discutida e não se explica na review porque foi tomada.

## Revisão

A Definition of Done é revista em cada retrospetiva: a equipa vê se algo dado como feito voltou atrás e se algum critério deve mudar. As alterações ficam registadas neste documento, com a data na última revisão.

| Data | Alteração | Porquê |
|---|---|---|
| 2026-12-01 | Tabelas no ficheiro do schema da fatia e seed com os dados da história | Tirar o modelo de dados e o seed do caminho crítico das outras fatias (EN-13 e EN-16) |
| 2026-12-02 | Cada história traz os seus testes: unitários, de integração e de contrato | "Os testes passam" não obrigava a escrevê-los, e o [âmbito do Sprint B](../sprint-a/10-next-sprint-scope.md) põe os testes nos critérios de cada história (SB-05) |
