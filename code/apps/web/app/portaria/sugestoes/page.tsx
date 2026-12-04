import { listMatchSuggestions } from "@/lib/api";
import { DecisionForm } from "./decision-form";

export const dynamic = "force-dynamic";

const dateTime = (value: string) =>
  new Date(value).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });

const percent = (value: number) => `${Math.round(value * 100)}%`;

// US-12.2 e US-14: a fila de possíveis correspondências. O vigilante decide;
// o dono só é avisado depois de uma validação, e nunca vê o objeto (FB-01).
export default async function SuggestionsPage() {
  const suggestions = await listMatchSuggestions();

  return (
    <main className="page page-width">
      <h1 className="page-title">Possíveis correspondências</h1>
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
                  <strong>Possível correspondência · {percent(s.score.value)}</strong>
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
