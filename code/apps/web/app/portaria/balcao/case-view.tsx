import type { ReactNode } from "react";
import type { DeskCase, DeskLostReport, Option } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/found-item-status";
import { DecisionForm } from "./decision-form";

const dateTime = (value: string) =>
  new Date(value).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });

// As perdas do formulário (US-31) têm os espaços e o intervalo; as do assistente ainda
// têm o local e a hora em texto.
function whereLost(report: DeskLostReport) {
  if (report.locations.length === 0) {
    return report.location;
  }
  const places = report.locations.join(", ");
  return report.approximateLocation ? `${places} (aproximado)` : places;
}

function whenLost(report: DeskLostReport) {
  return report.lostBetween
    ? `Entre ${dateTime(report.lostBetween.from)} e ${dateTime(report.lostBetween.to)}`
    : report.timeDescription;
}

// Só nestes estados o objeto ainda pode ser entregue: em custódia decide-se a posse
// (US-21); em confirmação, a posse já foi aprovada e falta a entrega (US-24).
const AT_THE_DESK = ["IN_CUSTODY", "IN_CONFIRMATION"];

/** O resultado da decisão acabada de registar, que vem no endereço da página. */
export type DecisionResult = "aprovada" | "rejeitada";

/** Lê o `?decisao=` do endereço: só os dois valores que a decisão põe lá. */
export function decisionResult(value: unknown): DecisionResult | undefined {
  return value === "aprovada" || value === "rejeitada" ? value : undefined;
}

const RESULT_MESSAGES: Record<DecisionResult, string> = {
  aprovada:
    "Posse aprovada. O objeto passou a «Em confirmação no balcão» e falta registar a entrega.",
  rejeitada: "Posse rejeitada. O objeto continua em custódia.",
};

/** Uma página do balcão que só mostra uma mensagem: caso inexistente ou sem permissão. */
export function DeskMessage({ children }: { children: ReactNode }) {
  return (
    <main className="page page-width">
      <h1 className="page-title">Balcão</h1>
      {children}
    </main>
  );
}

/**
 * O caso no balcão (US-20): a perda ao lado do objeto e dos seus detalhes privados,
 * as perguntas para o vigilante fazer de viva voz e a decisão sobre a posse (US-21).
 * A pessoa nunca vê este ecrã.
 */
export function CaseView({
  deskCase,
  categories,
  decided,
}: {
  deskCase: DeskCase;
  categories: Option[];
  /** A decisão acabada de registar, para a mostrar no topo. */
  decided?: DecisionResult;
}) {
  const { lostReport, foundItem, questions } = deskCase;
  const { marks, contents, serialNumber } = foundItem.privateDetails;
  const category =
    categories.find((option) => option.id === foundItem.category)?.name ??
    foundItem.category;
  const status = STATUS_LABELS[foundItem.status] ?? foundItem.status;
  const where = lostReport && whereLost(lostReport);
  const when = lostReport && whenLost(lostReport);

  return (
    <>
      {decided && (
        <p className="case-result" role="status">
          {RESULT_MESSAGES[decided]}
        </p>
      )}

      {!AT_THE_DESK.includes(foundItem.status) && (
        <p className="error case-warning" role="status">
          Este objeto está «{status}»: já não pode ser entregue.
        </p>
      )}

      <div className="case-columns">
        <section className="panel" aria-labelledby="lost-title">
          <h2 id="lost-title" className="panel-bar">
            Perda
          </h2>
          <div className="panel-body">
            {lostReport ? (
              <dl className="record">
                <div>
                  <dt>Dono</dt>
                  <dd>{lostReport.owner?.name ?? "Ainda não disponível"}</dd>
                </div>
                <div>
                  <dt>Descrição</dt>
                  <dd>{lostReport.description}</dd>
                </div>
                {lostReport.details && (
                  <div>
                    <dt>Detalhes</dt>
                    <dd>{lostReport.details}</dd>
                  </div>
                )}
                {where && (
                  <div>
                    <dt>Onde</dt>
                    <dd>{where}</dd>
                  </div>
                )}
                {when && (
                  <div>
                    <dt>Quando</dt>
                    <dd>{when}</dd>
                  </div>
                )}
                <div>
                  <dt>Registada em</dt>
                  <dd>{dateTime(lostReport.createdAt)}</dd>
                </div>
              </dl>
            ) : (
              <p className="muted">
                Sem aviso, o caso não tem perda. Decide-se pelas respostas sobre
                o objeto e pela identidade da pessoa.
              </p>
            )}
          </div>
        </section>

        <section className="panel" aria-labelledby="item-title">
          <h2 id="item-title" className="panel-bar">
            Objeto encontrado
          </h2>
          <div className="panel-body">
            <dl className="record">
              <div>
                <dt>Código</dt>
                <dd>{foundItem.custodyCode}</dd>
              </div>
              <div>
                <dt>Estado</dt>
                <dd>{status}</dd>
              </div>
              <div>
                <dt>Categoria</dt>
                <dd>{category}</dd>
              </div>
              <div>
                <dt>Descrição</dt>
                <dd>{foundItem.description}</dd>
              </div>
              {marks && (
                <div>
                  <dt>Marcas (privado)</dt>
                  <dd>{marks}</dd>
                </div>
              )}
              {contents && (
                <div>
                  <dt>Conteúdo (privado)</dt>
                  <dd>{contents}</dd>
                </div>
              )}
              {serialNumber && (
                <div>
                  <dt>N.º de série (privado)</dt>
                  <dd>{serialNumber}</dd>
                </div>
              )}
              {foundItem.location && (
                <div>
                  <dt>Onde</dt>
                  <dd>{foundItem.location}</dd>
                </div>
              )}
              <div>
                <dt>Quando</dt>
                <dd>{dateTime(foundItem.foundAt)}</dd>
              </div>
              <div>
                <dt>Guardado em</dt>
                <dd>{foundItem.dropOffPoint.name}</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      <section
        className="panel case-questions"
        aria-labelledby="questions-title"
      >
        <h2 id="questions-title" className="panel-bar">
          Perguntas para fazer de viva voz
        </h2>
        <div className="panel-body">
          <ol>
            {questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ol>
          <p className="muted">
            Compara as respostas com os detalhes privados e confirma a
            identidade. Não mostres este ecrã à pessoa.
          </p>
        </div>
      </section>

      {foundItem.status === "IN_CUSTODY" && (
        <DecisionForm
          caseCode={deskCase.caseCode}
          foundItemId={foundItem.id}
        />
      )}
      {foundItem.status === "IN_CONFIRMATION" && (
        <section
          className="panel case-decision"
          aria-labelledby="decision-title"
        >
          <h2 id="decision-title" className="panel-bar">
            Decisão sobre a posse
          </h2>
          <div className="panel-body">
            <p>
              A posse deste objeto já foi aprovada. Falta registar a entrega.
            </p>
          </div>
        </section>
      )}
    </>
  );
}
