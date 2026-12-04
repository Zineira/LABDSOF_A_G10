import Link from "next/link";
import { notFound } from "next/navigation";
import { getLostItem, type LostReportStatus } from "@/lib/api";

const STATUS: Record<LostReportStatus, string> = {
  OPEN: "A procurar correspondências",
  POSSIBLE_MATCH: "Possível correspondência",
  RESOLVED: "Entregue",
  CANCELLED: "Cancelado",
  EXPIRED: "Expirado",
};

function lisbon(value: string, options: Intl.DateTimeFormatOptions) {
  return new Date(value).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    ...options,
  });
}

/** "03/12/2026, entre as 13:00 e as 17:00", ou com os dois dias se forem diferentes. */
function interval({ from, to }: { from: string; to: string }) {
  const dayFrom = lisbon(from, { dateStyle: "short" });
  const dayTo = lisbon(to, { dateStyle: "short" });
  const hourFrom = lisbon(from, { timeStyle: "short" });
  const hourTo = lisbon(to, { timeStyle: "short" });
  return dayFrom === dayTo
    ? `${dayFrom}, entre as ${hourFrom} e as ${hourTo}`
    : `Entre ${dayFrom} às ${hourFrom} e ${dayTo} às ${hourTo}`;
}

export default async function LostItemPage({
  params,
}: PageProps<"/lost-items/[id]">) {
  const { id } = await params;
  const report = await getLostItem(id);
  if (!report) {
    notFound();
  }

  // Os registos do assistente ainda têm o local e a hora em texto (até à US-05).
  const where =
    report.locations.length > 0
      ? `${report.locations.join(", ")}${report.approximateLocation ? " (aproximado)" : ""}`
      : report.location;
  const when = report.lostBetween
    ? interval(report.lostBetween)
    : report.timeDescription;

  return (
    <main className="page page-width">
      <h1 className="page-title">Registo de perda criado</h1>
      <dl className="record">
        <div>
          <dt>Estado</dt>
          <dd>{STATUS[report.status]}</dd>
        </div>
        <div>
          <dt>Descrição</dt>
          <dd>{report.description}</dd>
        </div>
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
        {report.details && (
          <div>
            <dt>Detalhes</dt>
            <dd>{report.details}</dd>
          </div>
        )}
        <div>
          <dt>Registado em</dt>
          <dd>{lisbon(report.createdAt, {})}</dd>
        </div>
        <div>
          <dt>Identificador</dt>
          <dd>
            <code>{report.id}</code>
          </dd>
        </div>
      </dl>
      <div className="actions">
        <Link href="/" className="button">
          Registar outra perda
        </Link>
      </div>
    </main>
  );
}
