import Link from "next/link";
import { listMatchSuggestions } from "@/lib/api";
import { Notice } from "../../notice";
import { DecisionForm } from "./decision-form";

export const metadata = { title: "Possíveis correspondências" };

export const dynamic = "force-dynamic";

const dateTime = (value: string) =>
  new Date(value).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });

// Uma faixa e não a percentagem: «100%» lia-se como certeza (#224). A pontuação não é uma
// probabilidade: serve para ordenar a fila, e o valor exato fica para a avaliação (EV-02).
function resemblance(value: number): string {
  if (value >= 0.95) return "semelhança forte";
  if (value >= 0.75) return "semelhança média";
  return "semelhança fraca";
}

// O mesmo formato que a api gera (suggestions/case-code.ts): só um código válido aparece.
const CASE_CODE = /^CASO-[A-HJKMNP-Z2-9]{6}$/;

/** A confirmação da última decisão, que a ação põe no endereço (#226). */
function DecisionResult({
  validated,
  rejected,
  remaining,
}: {
  validated?: string;
  rejected: boolean;
  /** Quantas sugestões faltam decidir. */
  remaining: number;
}) {
  if (validated && CASE_CODE.test(validated)) {
    return (
      <Notice key={validated}>
        <p>
          Sugestão validada. O dono vai ser avisado com o código do caso{" "}
          <strong className="custody-code">{validated}</strong>, que mostra no
          balcão.
        </p>
        <div className="actions">
          <Link href={`/portaria/balcao?code=${validated}`}>
            Abrir o caso no balcão
          </Link>
        </div>
      </Notice>
    );
  }
  if (rejected) {
    // Rejeitar duas seguidas dá o mesmo endereço: a chave muda com a fila.
    return (
      <Notice key={`rejeitada-${remaining}`}>
        <p>Sugestão marcada como «não corresponde». Ninguém é avisado.</p>
      </Notice>
    );
  }
  return null;
}

// US-12.2 e US-14: a fila de possíveis correspondências. O vigilante decide;
// o dono só é avisado depois de uma validação, e nunca vê o objeto (FB-01).
export default async function SuggestionsPage({
  searchParams,
}: PageProps<"/portaria/sugestoes">) {
  const { validada, rejeitada } = await searchParams;
  const suggestions = await listMatchSuggestions();

  return (
    <main className="page page-width">
      <h1 className="page-title">Possíveis correspondências</h1>
      {suggestions !== null && (
        <DecisionResult
          validated={typeof validada === "string" ? validada : undefined}
          rejected={rejeitada === "1"}
          remaining={suggestions.length}
        />
      )}
      {suggestions === null ? (
        <p>Só os vigilantes da portaria veem as sugestões.</p>
      ) : suggestions.length === 0 ? (
        <p>Não há sugestões por decidir.</p>
      ) : (
        <>
          {suggestions.some((s) => s.withoutAi) && (
            <p className="muted">
              Sugestões marcadas «sem IA» foram calculadas só pelas regras
              (categoria, local, datas e palavras em comum).
            </p>
          )}
          <ol className="suggestions">
            {suggestions.map((s) => (
              <li key={s.id} className="suggestion">
                <p>
                  <strong>
                    Possível correspondência · {resemblance(s.score.value)}
                  </strong>
                  {s.withoutAi && <span className="muted"> · sem IA</span>}
                </p>
                <p className="muted">{s.score.explanation}</p>
                <div className="suggestion-pair">
                  <dl className="record">
                    <div>
                      <dt>Perda</dt>
                      <dd>{s.lostReport.description}</dd>
                    </div>
                    {s.lostReport.additionalDescription && (
                      <div>
                        <dt>Detalhes dados pelo dono</dt>
                        <dd>{s.lostReport.additionalDescription}</dd>
                      </div>
                    )}
                    {s.lostReport.locations.length > 0 && (
                      <div>
                        <dt>Onde</dt>
                        <dd>
                          {s.lostReport.locations.join(", ")}
                          {s.lostReport.approximateLocation && " (aproximado)"}
                        </dd>
                      </div>
                    )}
                    {s.lostReport.lostBetween && (
                      <div>
                        <dt>Quando</dt>
                        <dd>
                          entre {dateTime(s.lostReport.lostBetween.from)} e{" "}
                          {dateTime(s.lostReport.lostBetween.to)}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <dl className="record">
                    <div>
                      <dt>Objeto {s.foundItem.custodyCode}</dt>
                      <dd>{s.foundItem.description}</dd>
                    </div>
                    {s.foundItem.location && (
                      <div>
                        <dt>Onde foi encontrado</dt>
                        <dd>{s.foundItem.location}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Quando</dt>
                      <dd>{dateTime(s.foundItem.foundAt)}</dd>
                    </div>
                    <div>
                      <dt>Guardado em</dt>
                      <dd>{s.foundItem.dropOffPoint.name}</dd>
                    </div>
                  </dl>
                </div>
                <DecisionForm id={s.id} />
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
