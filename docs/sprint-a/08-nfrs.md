# Requisitos não funcionais

**Estado:** Concluído · **Responsável:** Nuno Oliveira · **Última revisão:** 2027-01-01

> Cada requisito deve ser mensurável e ter uma forma de verificação.

Os valores-alvo são para a escala de um campus e são revistos no fim do Sprint B, com medições reais. Os valores marcados com † são propostas novas; os outros já estão noutros documentos (backlog, [doc 07](07-operating-costs.md), [doc 11](11-responsible-ai.md) e [doc 12](12-security-and-privacy.md)).

| ID | Categoria | Requisito | Como verificar | Prioridade |
|---|---|---|---|---|
| NFR-01 | Segurança | Todos os endpoints, exceto a informação pública sobre onde entregar um objeto (`GET /drop-off-points`, US-32), exigem sessão e verificam o papel e o dono do recurso; nenhum membro acede a objetos encontrados ([ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md)) | Testes de integração por papel em cada endpoint sensível, incluindo pedidos com o ID de outra pessoa (403) (US-02) | Must |
| NFR-02 | Privacidade | Detalhes privados, identidade e fotos nunca chegam ao worker, aos eventos, ao modelo nem aos logs: 0 ocorrências. As únicas exceções são o email do dono e a descrição da perda numa linha, até 80 caracteres (US-36), que vão para o fornecedor de email no aviso, sem detalhes do objeto encontrado | Teste que inspeciona os payloads dos eventos e o prompt (US-15); revisão dos logs no EV-05 | Must |
| NFR-03 | Disponibilidade e resiliência | Com o modelo ou o worker em baixo, o formulário, o inventário e o balcão continuam a funcionar; nenhum evento se perde se o broker cair ([ADR-005](../adr/ADR-005-comunicacao-assincrona.md)) | Guião de modo degradado (EN-08) no fim do Sprint B; teste de integração do outbox | Must |
| NFR-04 | Desempenho | p95 da resposta do assistente ≤ 15 s, com uma pessoa de cada vez e o modelo carregado, e aviso na página ao fim de 5 s ‡; p95 entre o registo e a sugestão gravada ≤ 60 s; p95 dos endpoints síncronos ≤ 500 ms com 20 utilizadores em simultâneo † | Métricas da api e do worker (EN-06); teste de carga (EV-06) e `perf/assistant.mjs` para o assistente, com os [resultados](../sprint-b/09-desempenho-e-escalabilidade.md) (por agora só ensaios locais) | Should |
| NFR-05 | Usabilidade e acessibilidade | WCAG 2.1 AA nas páginas do membro e do vigilante, em ecrãs a partir de 375 px; registar um objeto em ≤ 1 min (M4) | Revisão com axe ou Lighthouse e só com teclado (EV-04), com os [resultados](../sprint-c/acessibilidade.md); teste de usabilidade (EV-03) | Must |
| NFR-06 | Observabilidade | Logs JSON com correlation ID na api, no worker e nos eventos; health check em cada componente. SLIs: taxa de erros 5xx da api, latência p95, tamanho da fila e da dead-letter queue, disponibilidade do modelo | Dashboard (EN-10); um pedido seguido de ponta a ponta pelo correlation ID | Must |
| NFR-07 | Manutenibilidade | CI verde obrigatório para merge; lint e testes em cada PR; cobertura ≥ 70% nas regras de negócio da api † | GitHub Actions (EN-02); relatório de cobertura | Should |
| NFR-08 | IA (qualidade, latência, custo) | Recall@3 ≥ 80% e precisão ≥ 70% na correspondência; extração ≥ 90%; 0 valores inventados; custo dentro da estimativa do [doc 07](07-operating-costs.md) | Avaliação offline (EV-02) com o dataset EV-01 ([doc 11](11-responsible-ai.md)) | Must |
| NFR-09 | Recuperação | Perda máxima de 24 h de dados (`pg_dump` diário, [doc 04](04-domain-model.md)); reposição em ≤ 1 h † | Teste de reposição (EN-11) | Should |

‡ **O limite inicial, p95 ≤ 5 s, não foi cumprido.** Num PC, com o modelo carregado e uma pessoa de cada vez, o p95 foi de 12,9 s ([medição](../sprint-b/09-desempenho-e-escalabilidade.md#assistente-com-o-modelo-2027-01-01), #223). O servidor de demonstração ainda não foi medido. O motivo é o modelo correr em CPU, sem GPU, e uma frase completa precisar de duas chamadas. Para chegar aos 5 s era preciso uma GPU, outro modelo ou dar menos trabalho à IA. A 2027-01-01, o limite passou para 15 s, e ao fim de 5 s a página avisa que está a demorar e dá o link do formulário.
