# Definition of Ready

**Estado:** Aceite · **Última revisão:** 2026-11-01

Uma issue pode passar de *Refinement* para *Ready* (e entrar num sprint) quando:

- [ ] Tem título e descrição claros; uma story segue o formato "Como <persona>, quero <ação> para <benefício>"<br>
  *Porquê:* Quem a vai fazer percebe para quem é e porquê sem ter de perguntar ao Product Owner.
- [ ] Tem critérios de aceitação verificáveis<br>
  *Porquê:* São o que se testa e o que se mostra na review; sem eles não há forma de dizer que está feita (DoD).
- [ ] Tem a label de tipo (`story`, `task` ou `bug`)<br>
  *Porquê:* Define o tipo de commit e separa funcionalidades de trabalho técnico no board.
- [ ] Tem *Priority* e *Estimate* preenchidos no Project<br>
  *Porquê:* Sem prioridade não se sabe o que sai primeiro se faltar capacidade; sem estimativa não se planeia o sprint nem se mede a velocidade.
- [ ] Não tem dependências por resolver; se tiver, fica com `blocked`<br>
  *Porquê:* Uma issue bloqueada no meio do sprint deixa alguém parado; as fatias verticais existem para evitar isso.
- [ ] Cabe num sprint; se não couber, é dividida em sub-issues<br>
  *Porquê:* Uma issue que passa de sprint não se pode dar como feita na review e esconde o atraso.

## Revisão

A Definition of Ready é revista em cada retrospetiva: a equipa vê se alguma issue entrou no sprint sem estar pronta e se algum critério deve mudar. As alterações ficam registadas neste documento, com a data na última revisão.
