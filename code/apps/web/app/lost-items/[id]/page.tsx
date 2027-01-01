import Link from "next/link";
import { notFound } from "next/navigation";
import { getLostItem, type LostReportStatus, listMyLostItems } from "@/lib/api";
import { Notice } from "../../notice";
import { STATUS_LABEL } from "../status";
import { CancelReport } from "./cancel-report";

export const metadata = { title: "Registo de perda" };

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

/**
 * O que a pessoa acabou de fazer, que a ação põe no endereço (`?feito=`). Só aparece se
 * o estado do registo o confirmar: um endereço antigo não mostra uma mensagem errada.
 */
function resultMessage(done: unknown, status: LostReportStatus) {
  if (status === "CANCELLED") {
    return done === "cancelada"
      ? "Registo cancelado. Já não procuramos este objeto."
      : undefined;
  }
  if (status !== "OPEN") return undefined;
  if (done === "registada") {
    return "Perda registada. Avisamos-te quando houver uma possível correspondência.";
  }
  if (done === "editada") {
    return "Alterações guardadas. Continuamos a procurar com os dados novos.";
  }
  return undefined;
}

export default async function LostItemPage({
  params,
  searchParams,
}: PageProps<"/lost-items/[id]">) {
  const { id } = await params;
  const { feito } = await searchParams;
  const report = await getLostItem(id);
  if (!report) {
    notFound();
  }

  // Só o dono edita e cancela; o vigilante e o administrador só leem.
  const mine = (await listMyLostItems()).some((r) => r.id === report.id);
  const open = report.status === "OPEN";
  const canCancel = open || report.status === "POSSIBLE_MATCH";

  const message = mine ? resultMessage(feito, report.status) : undefined;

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
      <h1 className="page-title">Registo de perda</h1>
      {message && (
        <Notice key={String(feito)}>
          <p>{message}</p>
        </Notice>
      )}
      <dl className="record">
        <div>
          <dt>Estado</dt>
          <dd>{STATUS_LABEL[report.status]}</dd>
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
      </dl>
      {mine && canCancel && (
        <CancelReport id={report.id}>
          {open && (
            <Link href={`/lost-items/${report.id}/editar`} className="button">
              Editar
            </Link>
          )}
        </CancelReport>
      )}
      <div className="actions">
        <Link href="/minhas-perdas" className="button">
          Ver as minhas perdas
        </Link>
        <Link href="/">Registar outra perda</Link>
      </div>
    </main>
  );
}
