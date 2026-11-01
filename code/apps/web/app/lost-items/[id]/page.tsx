import Link from "next/link";
import { notFound } from "next/navigation";
import { getLostItem } from "@/lib/api";

export default async function LostItemPage({
  params,
}: PageProps<"/lost-items/[id]">) {
  const { id } = await params;
  const report = await getLostItem(id);
  if (!report) {
    notFound();
  }

  return (
    <main className="page page-width">
      <h1 className="page-title">Registo de perda criado</h1>
      <dl className="record">
        <div>
          <dt>Descrição</dt>
          <dd>{report.description}</dd>
        </div>
        {report.location && (
          <div>
            <dt>Local</dt>
            <dd>{report.location}</dd>
          </div>
        )}
        {report.timeDescription && (
          <div>
            <dt>Quando</dt>
            <dd>{report.timeDescription}</dd>
          </div>
        )}
        {report.details && (
          <div>
            <dt>Detalhes privados</dt>
            <dd>{report.details}</dd>
          </div>
        )}
        <div>
          <dt>Registado em</dt>
          <dd>
            {new Date(report.createdAt).toLocaleString("pt-PT", {
              timeZone: "Europe/Lisbon",
            })}
          </dd>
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
