# Fotos dos objetos

**Estado:** Feito · **Responsável:** Nuno Oliveira (F2) · **Última revisão:** 2026-12-31

Este documento descreve as fotos dos objetos em custódia da US-08.2 (#126): como o vigilante as junta, quem as vê e o que a api faz para que não saiam da portaria. A decisão de as guardar na base de dados está no [ADR-010](../adr/ADR-010-fotos-na-base-de-dados.md).

## Como funciona

Depois de registar um objeto, o vigilante fica na página do objeto, onde vê o código de custódia para a etiqueta. Nessa página há uma secção «Fotos», onde pode juntar uma foto de cada vez, até cinco. No telemóvel, o campo abre a câmara traseira. As fotos aparecem também no caso do balcão, ao lado dos detalhes privados, para o vigilante reconhecer o objeto na prateleira. Depois da entrega, da doação ou do descarte, já não se juntam fotos.

As fotos são apagadas com os detalhes privados, nos prazos da retenção (US-25): quando o objeto fica para doação ou descarte por ninguém o ter reclamado, e quando o caso fechado é anonimizado. Servem só para reconhecer o objeto no balcão, por isso não ficam para as estatísticas.

## Regras

A api aplica as seguintes regras a cada foto:

- só aceita JPEG e PNG, reconhecidos pelos primeiros bytes do ficheiro, e não pelo nome nem pelo tipo que o browser envia;
- recusa ficheiros com mais de 5 MB (413) e mais de cinco fotos por objeto (409). O objeto fica bloqueado enquanto se conta, por isso dois envios ao mesmo tempo não passam do limite;
- tira os metadados antes de guardar, como a localização GPS, a data e o modelo da câmara, sem mudar a imagem. Ficam só a orientação, para a foto tirada ao alto não aparecer deitada, e o perfil de cor;
- guarda a foto só até ao fim da imagem principal: o que vier a seguir, como o vídeo de uma «foto com movimento», não é guardado;
- serve a imagem só ao vigilante e ao administrador, sem cache no browser, e regista cada visualização na auditoria como `PRIVATE_DETAILS_VIEWED`.

Juntar uma foto não publica nenhum evento, por isso a foto nunca chega ao worker nem ao modelo de linguagem. O browser também nunca fala com a api: a web pede a imagem com a sessão do vigilante, em `/api/fotos/…`, e devolve só a imagem.

## Endpoints

| Método e caminho | O que faz |
| --- | --- |
| `POST /found-items/{id}/photos` | Junta uma foto, em `multipart/form-data` no campo `photo` |
| `GET /found-items/{id}/photos` | Lista as fotos do objeto, sem a imagem |
| `GET /found-items/{id}/photos/{photoId}` | Devolve a imagem |

Os três estão no contrato (`FoundItemPhoto`) e na tabela de permissões.

## Testes

O teste `retention.e2e-spec.ts` verifica que as fotos saem nos dois prazos e que as de um objeto recente ficam. O teste unitário `photo-image.spec.ts` verifica o reconhecimento do tipo, a remoção dos metadados, a orientação e o perfil de cor que ficam, e o corte depois do fim da imagem. A limpeza também foi experimentada com fotos JPEG reais, normais e progressivas, com orientação, GPS e perfil de cor: os píxeis ficaram iguais, a orientação e o perfil ficaram, e o GPS, o modelo da câmara e o vídeo saíram. O teste de integração `found-item-photos.e2e-spec.ts` corre contra a base de dados e verifica o seguinte:

- uma ou mais fotos ficam guardadas e listadas;
- a imagem volta com o tipo certo, sem cache, e fica na auditoria;
- o EXIF sai antes de guardar;
- o membro recebe sempre 403;
- não se publica nenhum evento;
- os ficheiros que não são JPEG nem PNG, os grandes demais, a sexta foto (também com envios ao mesmo tempo) e as fotos de objetos já entregues são recusados.

As imagens dos testes são geradas no próprio teste (`test/support/photos.ts`), para não haver ficheiros binários no repositório.
