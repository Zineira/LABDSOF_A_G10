# Definition of Ready

**Estado:** Aceite · **Última revisão:** 2027-01-02

Uma issue pode passar de *Refinement* para *Ready* (e entrar num sprint) quando:

- [ ] Tem título e descrição claros; uma story segue o formato "Como <persona>, quero <ação> para <benefício>", com uma persona ou um papel de quem usa o produto<br>
  *Porquê:* Quem a vai fazer percebe para quem é e porquê sem ter de perguntar ao Product Owner.
- [ ] Uma story ou task tem contexto e âmbito: o que já existe e que problema fica por resolver, o que se desenvolve e o que fica de fora<br>
  *Porquê:* Quem não escreveu a issue percebe o objetivo e o que tem de fazer, e não desenvolve a mais nem a menos.
- [ ] Tem critérios de aceitação que se podem testar: cada um diz uma situação e o resultado que se observa ou se mede, e nenhum se limita a repetir o título. Quando se aplicam, incluem os erros, os limites e quem não tem permissão<br>
  *Porquê:* São o que se testa e o que se mostra na review; sem eles não há forma de dizer que está feita (DoD). Os erros e as permissões são o que mais falta quando só se descreve o caso que corre bem.
- [ ] Tem a label de tipo: `story` quando quem usa o produto vê o resultado, `task` quando não vê, `bug` quando algo não funciona<br>
  *Porquê:* Define o tipo de commit e separa funcionalidades de trabalho técnico no board.
- [ ] Tem *Priority* no Project e, se não tiver sub-issues, *Estimate*. Uma issue com sub-issues não tem pontos, porque contam os das sub-issues; cerimónias, feedback e gestão não têm pontos<br>
  *Porquê:* Sem prioridade não se sabe o que sai primeiro se faltar capacidade; sem estimativa não se planeia o sprint. Pontos na mãe e nas filhas contam duas vezes, e pontos em cerimónias inflacionam a velocidade.
- [ ] Tem um só responsável (*Assignees*). Trabalho de toda a equipa tem um responsável que garante que fica feito, com uma linha por pessoa no texto<br>
  *Porquê:* Uma issue com cinco responsáveis não tem nenhum, e não serve de evidência da contribuição de cada um.
- [ ] As issues da equipa de que depende estão ligadas como *Blocked by* e planeadas antes dela. A label `blocked` fica só para o que depende de fora da equipa (docentes, balcões, decisões externas)<br>
  *Porquê:* A relação aparece no board e resolve-se sozinha quando a outra issue fecha; o `blocked` usado para "ainda não" deixa de avisar quando há um bloqueio real.
- [ ] Cabe num sprint; se não couber, é dividida em sub-issues<br>
  *Porquê:* Uma issue que passa de sprint não se pode dar como feita na review e esconde o atraso.

## Revisão

A Definition of Ready é revista em cada retrospetiva: a equipa vê se alguma issue entrou no sprint sem estar pronta e se algum critério deve mudar. As alterações ficam registadas neste documento, com a data na última revisão.

| Data | Alteração | Porquê |
|---|---|---|
| 2026-12-01 | Critérios que se verificam, pontos só nas folhas, um só responsável, dependências como *Blocked by* e `blocked` só para bloqueios externos | Crítica às issues na review do Sprint A ([FB-02](../feedback/investor-feedback.md)) |
| 2027-01-02 | Contexto e âmbito obrigatórios; cada critério diz uma situação e um resultado, com os erros, os limites e as permissões. Aplica-se às issues por começar: as que estão feitas ou em review mantêm os critérios | Na review do Sprint B, o professor disse que outro developer não percebia, só pela issue, o objetivo nem o que tinha de desenvolver ([retrospetiva](retrospetivas.md), SB-04, #142) |
