import Link from "next/link";
import { listMyLostItems, type MyLostReport } from "@/lib/api";
import { STATUS_LABEL } from "../lost-items/status";

export const metadata = { title: "As minhas perdas" };

function lisbon(iso: string) {
  return new Date(iso).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function where(report: MyLostReport) {
  if (report.locations.length === 0) return null;
  const places = report.locations.join(", ");
  return report.approximateLocation ? `${places} (aproximado)` : places;
}

/** As minhas perdas e o estado de cada uma (US-06). */
export default async function MyLostItemsPage() {
  const reports = await listMyLostItems();

  return (
    <main className="page page-width">
      <h1 className="page-title">As minhas perdas</h1>
      {reports.length === 0 ? (
        <p className="muted">
          Ainda não registaste nenhuma perda.{" "}
          <Link href="/">Regista uma aqui.</Link>
        </p>
      ) : (
        <ul className="lost-list">
          {reports.map((report) => (
            <li key={report.id} className={`status-${report.status}`}>
              <div className="lost-head">
                <Link
                  href={`/lost-items/${report.id}`}
                  className="lost-description"
                >
                  {report.description}
                </Link>
                <span className="lost-status">
                  {STATUS_LABEL[report.status]}
                </span>
              </div>
              <span className="lost-meta">
                {[where(report), `atualizado a ${lisbon(report.updatedAt)}`]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {report.status === "POSSIBLE_MATCH" && report.dropOffPoint && (
                <p className="lost-next">
                  Vai a <strong>{report.dropOffPoint.name}</strong> (
                  {report.dropOffPoint.openingHours}) e mostra o código{" "}
                  <code>{report.caseCode}</code>. Leva um documento de
                  identificação: o vigilante vai confirmar que o objeto é teu.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {reports.length > 0 && (
        <div className="actions">
          <Link href="/" className="button">
            Registar outra perda
          </Link>
        </div>
      )}
    </main>
  );
}
