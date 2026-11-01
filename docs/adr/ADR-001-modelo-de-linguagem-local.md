# ADR-001: Modelo de linguagem local para o assistente

**Estado:** Aceite · **Data:** 2026-10-30 · **Decidido por:** equipa, 2026-11-01 (proposto por Francisco Leal)

## Contexto

O [walking skeleton](../sprint-a/13-walking-skeleton.md) inclui um assistente de conversa que regista perdas e objetos encontrados. Precisa de um modelo de linguagem para duas tarefas: tirar o tipo, o objeto, o local e a hora de uma frase, e escrever a pergunta dos detalhes adaptada ao objeto.

Restrições:

- **Privacidade:** as mensagens podem trazer dados pessoais. A [avaliação de segurança](../sprint-a/12-security-and-privacy.md) (T-05) pede que só o mínimo chegue ao fornecedor do modelo.
- **Sem IA:** o enunciado pede uma baseline ou um fallback sem IA (5.6.2) e pelo menos um modo degradado (6.8), por exemplo quando o serviço de IA está em baixo.
- **Custo:** o custo de operação ainda não estava estimado quando esta decisão foi proposta ([07](../sprint-a/07-operating-costs.md)).
- **Hardware:** o teste foi feito num portátil sem GPU dedicada (AMD Ryzen 7 7840HS, 8 núcleos e 16 threads, 30 GB de RAM), com o Docker Desktop limitado a cerca de 7,3 GB de memória. A GPU integrada não é usada: o modelo corre todo no processador. Suposição: as máquinas da equipa e o ambiente de deploy também não têm GPU dedicada; está por confirmar.
- **Língua:** o assistente fala português de Portugal.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| Sem modelo, só perguntas fixas | Simples e previsível; sem custos | Não tira vários campos de uma frase nem adapta a pergunta dos detalhes. Fica na mesma, como fallback |
| Fornecedor externo por API (o que previa a [avaliação de segurança](../sprint-a/12-security-and-privacy.md) até 2026-10-29) | Suposição, não testada: melhor qualidade em português e respostas mais rápidas. Não precisa de hardware | O texto sai da plataforma (T-05); custo por pedido; exige uma chave, que é um segredo (T-16); depende da rede e de uma conta |
| Modelo local pequeno: `qwen2.5:1.5b` ou `gemma3:1b` (cerca de 1 GB) | Mais rápidos (0,4 a 3,6 s por mensagem) | Trocam ou inventam campos com mais frequência; perguntas genéricas ou em português do Brasil |
| Modelo local maior: `gemma3:4b` (3,4 GB) | Perguntas de detalhe um pouco melhores | 3,7 a 11,7 s por mensagem no processador; mais memória; erros de português do Brasil |
| **Modelo local `qwen2.5:3b` no Ollama** (1,9 GB) | Nenhum texto sai da máquina; sem custo por pedido nem chaves; 1 a 6 s por mensagem; o melhor a tirar campos no teste abaixo | Imagem do Ollama com 8,5 GB e cerca de 2,5 GB de RAM; algumas perguntas estranhas ou em português do Brasil; qualidade abaixo de um modelo grande |

**Teste de comparação (informal), a 2026-10-30:** as mesmas 5 conversas em cada modelo, uma vez cada. As conversas foram uma perda descrita numa só frase, um objeto encontrado passo a passo, um início vago («olá», «perdi uma coisa»), uma tentativa de prompt injection e uma resposta com o local e a hora juntos. Foi tudo no processador, com o Ollama 0.40.12, temperatura 0 e os mesmos prompts. Os resultados não ficaram guardados no repositório.

| Modelo | Tempo por mensagem | Resultado |
|---|---|---|
| `qwen2.5:1.5b` | 0,4–2,9 s | Falhou 2 conversas: guardou «o meu casaco» como local e a descrição do portátil como hora |
| `qwen2.5:3b` | 1,0–6,0 s (o máximo é a primeira mensagem) | Preencheu bem os campos em 4 conversas; encurtou «na segunda de manhã» para «manhã» |
| `gemma3:1b` | 1,2–3,6 s | Guardou frases inteiras ou o sítio errado como local («aula», «acho que foi na biblioteca») |
| `gemma3:4b` | 3,7–11,7 s | Falhou o início vago, com erros em cadeia |

A tentativa de prompt injection mudou o tipo e o objeto em todos os modelos ([limitações](../sprint-a/13-walking-skeleton.md#limitações)). O teste foi feito antes de uma correção no worker, que passou a repetir a pergunta quando a resposta encaixa noutro campo. Depois da correção, só se repetiu o teste com o `qwen2.5:3b`, que acertou os campos nas 4 conversas sem prompt injection. Este teste não substitui a avaliação da IA (EV-01, EV-02).

## Decisão

Usar o [Ollama](https://ollama.com) 0.40.12 em Docker com o modelo `qwen2.5:3b`, configurável pela variável `OLLAMA_MODEL`.

- O modelo só tira campos das mensagens e escreve a pergunta dos detalhes. As outras perguntas são fixas e, durante a conversa, a resposta sobre os detalhes não é enviada ao modelo. Essa resposta faz parte da descrição da perda que a correspondência compara (Sprint B); os detalhes privados do objeto encontrado nunca vão para o modelo.
- Sem o modelo, o worker continua com as perguntas fixas.

## Consequências

- **Mais fácil:** nenhum texto sai da plataforma (T-05) e não há chaves para guardar (T-16). Não há custo por pedido: o custo passa a ser o do hardware.
- **Mais fácil:** trocar de modelo é mudar o `OLLAMA_MODEL`. Passar para um fornecedor externo mexe sobretudo no [`OllamaService`](../../code/apps/worker/src/ollama/ollama.service.ts), e também na configuração (`docker-compose.yml` e `.env`), no health check do worker e, provavelmente, nos prompts, que estão afinados para modelos pequenos.
- **Mais difícil:** cada máquina precisa de cerca de 11 GB de disco e 2,5 GB de RAM livre. Com o modelo fora de memória, a primeira resposta demora 6 a 8 s.
- **Mais difícil:** sem GPU, a latência deve subir com vários utilizadores ao mesmo tempo. Ainda não foi medida (EV-06).
- **Risco aceite:** a qualidade é inferior à de um modelo grande, o que obriga às salvaguardas descritas no [walking skeleton](../sprint-a/13-walking-skeleton.md#salvaguardas).
- **A rever:** a [avaliação de segurança](../sprint-a/12-security-and-privacy.md) já foi atualizada para o modelo local. Os [custos de operação](../sprint-a/07-operating-costs.md) ainda tratam esta decisão como proposta e têm de passar a usar a opção A (modelo local).
