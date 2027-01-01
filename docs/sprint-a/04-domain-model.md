# Modelo de domínio

**Estado:** Concluído · **Responsável:** Nuno Oliveira · **Última revisão:** 2026-12-31

O modelo descreve os conceitos do Lost&Found e as regras que os ligam. Segue o fluxo principal do [backlog](09-product-backlog.md) depois da decisão do FB-01 ([investor-feedback.md](../feedback/investor-feedback.md)):

1. O membro descreve a perda ao **assistente** (ou num formulário).
2. O **vigilante** regista o objeto entregue no balcão.
3. A **correspondência** (IA ou regras) é sugerida em segundo plano e **só o vigilante a vê**.
4. O vigilante **valida ou rejeita** a sugestão. Só depois de validada é que o membro recebe um **aviso sem detalhes do objeto** para ir ao balcão.
5. No balcão, o vigilante **confirma a posse** com perguntas sobre os detalhes privados e a identidade, e **entrega** o objeto.

## Diagrama

```mermaid
classDiagram
    direction LR

    class User {
        <<Aggregate root>>
        UserId id
        String externalId
        String displayName
        Email email
        Role role
    }

    class LostReport {
        <<Aggregate root>>
        LostReportId id
        UserId owner
        ItemDescription description
        List~SpaceRef~ locations
        Boolean approximateLocation
        TimeDescription lostAt
        String additionalDescription
        ReportSource source
        LostReportStatus status
        DateTime lastActivityAt
    }

    class FoundItem {
        <<Aggregate root>>
        FoundItemId id
        CustodyCode custodyCode
        UserId registeredBy
        Optional~UserId~ handedInBy
        ItemDescription description
        PrivateDetails privateDetails
        SpaceRef foundLocation
        TimeDescription foundAt
        DropOffPointId custodyPoint
        Photo[] photos
        FoundItemStatus status
        Date retentionUntil
    }

    class MatchSuggestion {
        <<Aggregate root>>
        MatchSuggestionId id
        LostReportId lostReport
        FoundItemId foundItem
        Score score
        String explanation
        MatchOrigin origin
        String modelVersion
        SuggestionStatus status
        Optional~UserId~ validatedBy
        Optional~DateTime~ validatedAt
        Optional~CaseCode~ caseCode
    }

    class DeskConfirmation {
        <<Aggregate root>>
        DeskConfirmationId id
        FoundItemId foundItem
        Optional~LostReportId~ lostReport
        Optional~MatchSuggestionId~ suggestion
        Optional~CaseCode~ caseCode
        Boolean withoutNotice
        UserId guard
        ConfirmationResult result
        String rejectionReason
        IdentityCheck identityCheck
    }

    class Handover {
        <<Entity>>
        UserId handedOverBy
        DateTime handedOverAt
    }

    class DropOffPoint {
        <<Entity>>
        DropOffPointId id
        String name
        String openingHours
    }

    class DetailsRequest {
        <<Entity>>
        LostReportId lostReport
        UserId requestedBy
        DateTime requestedAt
    }

    class Notification {
        <<Aggregate root>>
        NotificationId id
        UserId recipient
        NotificationType type
        DeliveryStatus status
        Int attempts
        String dedupKey
    }

    class AuditEntry {
        <<Aggregate root>>
        AuditEntryId id
        AuditAction action
        Optional~UserId~ actor
        Optional~Role~ actorRole
        Optional~FoundItemId~ foundItem
        Optional~String~ targetId
        Optional~String~ detail
        String correlationId
        DateTime at
    }

    class Space {
        <<Entity>>
        SpaceId id
        String building
        String room
    }

    class Category {
        <<Aggregate root>>
        CategoryId id
        String name
    }

    class ItemAttributes {
        <<Value object>>
        String type
        String color
        String brand
        String features
        AttributeOrigin origin
    }

    class MatchingProjection {
        <<Read model>>
        String category
        String description
        List~String~ locations
        Boolean approximateLocation
        String date
    }

    class Thanks {
        <<Aggregate root>>
        ThanksId id
        DeskConfirmationId deskConfirmation
        DateTime sentAt
    }

    User "1" --> "0..*" LostReport : reports (assistant or form)
    User "1" --> "0..*" FoundItem : registers (guard)
    LostReport "1" --> "0..*" MatchSuggestion : receives
    FoundItem "1" --> "0..*" MatchSuggestion : appears in
    MatchSuggestion "0..1" --> "0..1" DeskConfirmation : confirmed at the desk
    FoundItem "1" --> "0..*" DeskConfirmation : confirmed at the desk
    DeskConfirmation "1" *-- "0..1" Handover : ends with
    FoundItem "0..*" --> "1" DropOffPoint : stored at
    LostReport "1" --> "0..*" DetailsRequest : details requests
    LostReport ..> Space
    FoundItem ..> Space
    User "1" --> "0..*" Notification : receives
    User "1" --> "0..*" AuditEntry : generates
    Category "1" --> "0..*" LostReport : category
    Category "1" --> "0..*" FoundItem : category
    LostReport ..> ItemAttributes : attributes
    FoundItem ..> ItemAttributes : attributes
    MatchingProjection ..> MatchSuggestion : compares
    Thanks "0..1" --> "1" DeskConfirmation : thanks for
```

Fonte em PlantUML: [`04-domain-model.puml`](../diagrams/04-domain-model.puml).

Os agregados referenciam-se apenas por identificador. Assim cada agregado é alterado numa transação própria e pertence a uma só fatia, como pede a regra 4 do [backlog](09-product-backlog.md#divisão-por-fatias-verticais) ("cada fatia só escreve nas suas tabelas").

## O que já existe no walking skeleton

O [walking skeleton](13-walking-skeleton.md) implementa só uma parte deste modelo, no [`schema.prisma`](../../code/apps/api/prisma/schema.prisma):

| No skeleton | No modelo | O que falta (Sprint B) |
|---|---|---|
| `LostItemReport` (descrição, local, hora, detalhes) | `LostReport` | Dono, estado, categoria, local do catálogo, origem (assistente ou formulário) |
| `FoundItemReport` (descrição, local, hora, detalhes) | `FoundItem` | Detalhes privados separados, fotos, local de custódia, código de custódia, estado |
| — | `User`, `MatchSuggestion`, `DeskConfirmation`, `Notification`, `AuditEntry`, `DropOffPoint`, `Space` | Tudo |

No skeleton, um objeto encontrado também pode ser registado pelo assistente. No modelo, só o vigilante regista objetos (US-08); quem encontra recebe a indicação de onde o entregar (US-32).

## Bounded contexts

| Contexto | Responsabilidade | Agregados | Fatia |
|---|---|---|---|
| Identidade e auditoria | Quem é o utilizador, que papel tem, registo de ações sensíveis | `User`, `AuditEntry` | F2 |
| Perdas | Registo de perdas pelo assistente ou formulário, e acompanhamento | `LostReport`, `DetailsRequest` | F1 |
| Custódia | Objetos encontrados, locais de entrega, categorias, retenção | `FoundItem`, `DropOffPoint`, `Category` | F2 (registo), F3 (retenção) |
| Espaços | Cópia local do catálogo de espaços do ISEP (sistema externo simulado) | `Space` | F1 |
| Correspondência | Candidatos, pontuação (IA ou regras), sugestões para o vigilante validar | `MatchingProjection` (worker), `MatchSuggestion` | F4 |
| Confirmação e entrega | Confirmação de posse no balcão e entrega | `DeskConfirmation` (com `Handover`) | F3 |
| Notificações | Aviso ao membro, sem detalhes do objeto | `Notification` | F5 |
| Participação | Agradecimento a quem entregou o objeto (Sprint C) | `Thanks` | F1 |

## Entidades e value objects

| Elemento | Tipo | Descrição | Dados pessoais? |
|---|---|---|---|
| `User` | Aggregate root | Membro, vigilante ou administrador. Criado no primeiro login (simulado no MVP) | Sim (nome, email) |
| `Role` | Value object | `MEMBER`, `GUARD` (vigilante ou funcionário que guarda os objetos), `ADMIN` | Não |
| `LostReport` | Aggregate root | Registo de que um membro perdeu um objeto (US-05, US-31). Só o dono o vê | Sim (dono, texto livre) |
| `ReportSource` | Value object | `ASSISTANT` ou `FORM` | Não |
| `additionalDescription` | Atributo de `LostReport` | O que a pessoa acrescenta para descrever o objeto (cor, marca, autocolantes, conteúdo). É a resposta à pergunta dos detalhes do assistente. Não vai para o modelo durante a conversa do assistente (a extração usa só a primeira descrição), mas entra na correspondência, porque é o que distingue objetos parecidos. Não são dados pessoais nem os `PrivateDetails` do objeto encontrado | Pode ter |
| `FoundItem` | Aggregate root | Objeto entregue no balcão (US-08). Os membros nunca o veem. `handedInBy` é opcional: quem entrega pode não ter conta ou não querer ficar registado | Pode ter (fotos, nome num cartão) |
| `PrivateDetails` | Value object | Marcas, conteúdo, número de série. Só o vigilante os vê. Nunca vão para o modelo de linguagem nem são pedidos online | Pode ter |
| `ItemDescription` | Value object | Categoria, objeto e descrição | Pode ter |
| `Category` | Aggregate root | Categoria do objeto (cartões, periféricos, carregadores, guarda-chuvas…), gerida pelo administrador; no MVP vem de um seed | Não |
| `ItemAttributes` | Value object | Tipo, cor, marca e características extraídos pela IA ou introduzidos por uma pessoa, com a origem (`AI` ou `HUMAN`) (US-11) | Não |
| `TimeDescription` | Value object | Hora ou intervalo, como a pessoa o disse ("ontem à tarde") | Não |
| `SpaceRef` / `Space` | Value object / Entity | Edifício e sala do catálogo de espaços. Se o catálogo falhar, texto livre assinalado (US-30). Num registo de perda, quem não sabe ao certo onde perdeu pode indicar só o edifício ou vários espaços: o local fica marcado como aproximado (`approximateLocation`) e a correspondência dá-lhe menos peso (US-13, US-30) | Não |
| `DropOffPoint` | Entity | Local de entrega e custódia, com horário (Bloco B, Portaria H). Configurado pelo administrador (US-32) | Não |
| `CustodyCode` | Value object | Código para etiquetar o objeto (US-08) | Não |
| `MatchingProjection` | Read model (worker) | Cópia só com os campos públicos de perdas e objetos, que o worker usa para calcular candidatos. Sem identidade nem `PrivateDetails` | Não |
| `MatchSuggestion` | Aggregate root | Par (perda, encontrado) com pontuação, explicação e origem (`AI` ou `RULES`). Só o vigilante a vê (US-12). Guarda quem a validou e quando, e o código do caso gerado na validação (US-14) | Não (só referências) |
| `DeskConfirmation` | Aggregate root | Resultado da confirmação de posse no balcão (US-20, US-21). Liga sempre ao objeto. A perda, a sugestão e o código do caso são opcionais, porque a pessoa pode vir ao balcão sem aviso e o caso ser aberto a partir do inventário (`withoutNotice`): se a pessoa tiver um registo de perda, o vigilante liga-o; se não tiver, a confirmação fica só com o objeto e a identidade confirmada | Sim |
| `CaseCode` | Value object | Gerado quando o vigilante valida a sugestão. Vem no aviso, a pessoa mostra-o no balcão e a entrega exige-o, exceto num caso aberto sem aviso. Substitui um código de levantamento separado (US-17, US-20, US-21) | Não |
| `IdentityCheck` | Value object | Que a identidade foi confirmada e como (ex.: cartão do ISEP), sem copiar o número do documento | Não |
| `Handover` | Entity (dentro de `DeskConfirmation`) | Registo da entrega (US-24) | Sim |
| `DetailsRequest` | Entity | Pedido genérico de mais detalhes ao dono, sem informação do objeto encontrado (US-33) | Não |
| `Notification` | Aggregate root | Aviso a enviar, com tentativas e chave de deduplicação (US-17) | Sim (destinatário) |
| `AuditEntry` | Aggregate root | Registo imutável de ações sensíveis (US-03). Só se acrescentam linhas: a base de dados recusa alterações ([auditoria](../sprint-c/auditoria-das-acoes-sensiveis.md)) | Sim (ator) |
| `Thanks` | Aggregate root | Agradecimento a quem entregou o objeto, depois da entrega (US-28, Sprint C) | Não |

## Regras de negócio

**Registo**

1. Qualquer membro autenticado regista perdas, pelo assistente ou pelo formulário. O resultado é o mesmo registo.
2. O assistente só aceita valores que estejam na mensagem da pessoa, e a pessoa confirma o resumo antes de gravar (US-05). A conversa não é guardada.
3. Só o vigilante regista objetos encontrados. Um membro pode comunicar que encontrou algo (US-09, Sprint C), mas o objeto só entra na correspondência quando o vigilante o recebe.

**Visibilidade (FB-01)**

4. Os membros **nunca veem objetos encontrados**: não há catálogo, nem sugestões, nem detalhes nos avisos (US-22 passou a Won't).
5. O assistente não tem acesso ao inventário e nunca diz se há correspondência.
6. Os `PrivateDetails` e as fotos só são vistos pelo vigilante. Nunca são enviados ao modelo de linguagem (US-15). Na triagem, o vigilante vê do registo de perda só a descrição, a categoria, o local e a data, sem o nome nem o email do dono; a identidade só aparece quando a pessoa vem ao balcão (US-12, US-20).
7. Um pedido de mais detalhes ao dono pede só mais descrição do que ele perdeu, é sempre o mesmo texto genérico e nunca usa informação do objeto encontrado (US-33). O vigilante também o pode enviar a registos vagos sem correspondência, para o pedido não denunciar que há algo parecido em custódia (T-19).

**Correspondência**

8. Uma sugestão nunca muda sozinha o estado de uma perda ou de um objeto. A IA sugere, o vigilante decide.
9. O dono só é avisado depois de o vigilante validar a sugestão, mesmo quando a IA tem confiança alta. Nenhuma sugestão gera um aviso automático (decisão da equipa, 2026-10-31; US-14, US-17).
10. Cada sugestão indica a origem (`AI` ou `RULES`). O mesmo evento processado duas vezes não cria sugestões duplicadas (par único).

**Confirmação e entrega**

11. Só se entrega um objeto depois de uma `DeskConfirmation` aprovada, com perguntas sobre os detalhes privados e identidade confirmada. Com aviso, a entrega exige o código do caso; sem aviso, o vigilante abre o caso a partir do inventário e a entrega fica registada como «sem aviso» (US-20, US-24).
12. Rejeitar exige motivo, e o objeto continua em custódia.
13. Um objeto só pode ter uma confirmação aprovada. Na entrega: o objeto passa a `HANDED_OVER`, a perda a `RESOLVED` e as outras sugestões desse objeto e dessa perda a `OBSOLETE`.
14. Ver detalhes privados, consultar um registo de perda, confirmar ou rejeitar a posse, entregar e pedir detalhes geram sempre um `AuditEntry` (US-03, T-09).

**Retenção**

15. Os prazos são parâmetros, configurados por variável de ambiente. No fim, o objeto passa a `DONATED` ou `DISCARDED` e os dados pessoais são anonimizados (US-25, [12](12-security-and-privacy.md#retention-considerations)). Hoje, o Bloco B guarda os objetos até ao fim do semestre (C1).

**Participação**

16. Só se pode agradecer uma entrega concluída e em que quem encontrou o objeto ficou identificado: a `DeskConfirmation` tem de estar aprovada e ter `Handover`, e o `FoundItem` tem de ter `handedInBy`. Só o dono do registo de perda dessa confirmação (`LostReport.owner`) pode agradecer, e no máximo uma vez por entrega; uma entrega sem registo de perda não pode ser agradecida.

## Ciclo de vida

Os estados seguem o [backlog](09-product-backlog.md#abstração-do-produto), alinhado com o FB-01.

| Entidade | Estados | Transições | Quem as faz |
|---|---|---|---|
| `LostReport` | `OPEN` (Aberto), `POSSIBLE_MATCH` (Possível correspondência), `RESOLVED`, `CANCELLED`, `EXPIRED` | `OPEN → POSSIBLE_MATCH` quando o vigilante valida a sugestão e o dono é avisado (até lá o dono vê «Aberto») · `POSSIBLE_MATCH → OPEN` se a posse for rejeitada, ou se o objeto sair da custódia no fim da retenção · `POSSIBLE_MATCH → RESOLVED` na entrega · `OPEN → RESOLVED` numa entrega sem aviso ligada a este registo (US-24) · `→ CANCELLED` pelo dono · `OPEN/POSSIBLE_MATCH → EXPIRED` no fim do prazo, se não houver um objeto à espera no balcão (US-25) | Sistema, vigilante, dono |
| `FoundItem` | `PENDING_CONFIRMATION`, `IN_CUSTODY` (Em custódia), `IN_CONFIRMATION` (Em confirmação), `HANDED_OVER` (Entregue), `DONATED`, `DISCARDED` | `PENDING_CONFIRMATION → IN_CUSTODY` quando o vigilante recebe · `IN_CUSTODY → IN_CONFIRMATION` quando o vigilante aprova a posse no balcão (abrir o caso só lê; rejeitar deixa-o em custódia, [balcão](../sprint-b/06-balcao-confirmar-posse-e-entregar.md)) · `IN_CONFIRMATION → HANDED_OVER` na entrega · `IN_CUSTODY → DONATED/DISCARDED` no fim da retenção | Vigilante, sistema |
| `MatchSuggestion` | `PROPOSED`, `CONFIRMED` (Confirmada no balcão), `REJECTED`, `OBSOLETE` | `PROPOSED → REJECTED` pelo vigilante ("não corresponde") · `PROPOSED` validada pelo vigilante gera o código do caso e o aviso, e fica com `validatedBy` e `validatedAt` · `PROPOSED → CONFIRMED` na entrega ([balcão](../sprint-b/06-balcao-confirmar-posse-e-entregar.md)) · `→ OBSOLETE` quando a perda ou o objeto deixa de estar ativo | Vigilante, sistema |
| `DeskConfirmation` | `APPROVED`, `REJECTED`, `HANDED_OVER` | `APPROVED → HANDED_OVER` na entrega | Vigilante |
| `Notification` | `PENDING`, `SENT`, `FAILED` | `PENDING → SENT` · `PENDING → FAILED` depois das tentativas (dead-letter queue) | Sistema |

```mermaid
stateDiagram-v2
    direction LR
    [*] --> PENDING_CONFIRMATION : membro comunica (Sprint C)
    [*] --> IN_CUSTODY : vigilante regista
    PENDING_CONFIRMATION --> IN_CUSTODY : vigilante recebe
    IN_CUSTODY --> IN_CONFIRMATION : posse aprovada no balcão
    IN_CONFIRMATION --> HANDED_OVER : entrega
    IN_CUSTODY --> DONATED : fim da retenção
    IN_CUSTODY --> DISCARDED : fim da retenção
    HANDED_OVER --> [*]
    DONATED --> [*]
    DISCARDED --> [*]
```

Fonte em PlantUML: [`04-found-item-states.puml`](../diagrams/04-found-item-states.puml).

Retenção e eliminação: ver [12-security-and-privacy.md](12-security-and-privacy.md#retention-considerations).

## Propriedade e consistência

| Agregado | Componente dono | Consistência necessária | Justificação |
|---|---|---|---|
| `User`, `AuditEntry` | API (serviço de casos) | Forte | O papel decide o que cada um pode fazer. A auditoria não pode perder registos |
| `LostReport`, `FoundItem`, `DropOffPoint`, `Space`, `Category`, `DetailsRequest`, `Thanks` | API (serviço de casos) | Forte | O estado de um objeto não pode ficar ambíguo |
| `DeskConfirmation` (com `Handover`) | API (serviço de casos) | Forte | Não entregar o mesmo objeto duas vezes (regra 13): confirmação e entrega numa transação, com controlo de concorrência otimista sobre o `FoundItem` |
| `MatchingProjection` | Worker de IA (módulo de correspondência) | Eventual | Atualizada pelos eventos; pode ser reconstruída a partir dos registos |
| `MatchSuggestion` | Criada pelo worker (`MatchSuggested`) e guardada pela API, onde o vigilante a valida ou rejeita | Eventual na criação, forte na validação | Uma sugestão que chega segundos ou minutos depois não prejudica ninguém, porque o vigilante a valida antes de avisar o dono. A validação gera o código do caso numa transação da API |
| `Notification` | API (módulo de notificações) | Eventual | Envio em segundo plano, com novas tentativas e sem duplicados |

O worker recebe apenas o necessário para comparar (categoria, descrição, incluindo o que a pessoa acrescentou em `additionalDescription`, local, com a marca de aproximado, e hora). Nunca recebe `PrivateDetails`, fotos nem dados do utilizador (US-15, T-05).

## Persistência

| | |
|---|---|
| **Tecnologia** | PostgreSQL 18 com Prisma, como no walking skeleton. Um schema por componente (`cases` e `matching`), cada um com o seu utilizador de BD. Ver [ADR-004](../adr/ADR-004-base-de-dados.md) |
| **Backup e recuperação** | `pg_dump` diário guardado fora do servidor, com reposição testada (EN-11). As sugestões podem ser recalculadas a partir dos registos |
