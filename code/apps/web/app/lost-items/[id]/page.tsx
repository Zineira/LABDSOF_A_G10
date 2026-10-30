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
    <main>
      <h1>Registo de perda criado</h1>
      <dl>
        <dt>Descrição</dt>
        <dd>{report.description}</dd>
        {report.location && (
          <>
            <dt>Local</dt>
            <dd>{report.location}</dd>
          </>
        )}
        {report.timeDescription && (
          <>
            <dt>Quando</dt>
            <dd>{report.timeDescription}</dd>
          </>
        )}
        {report.details && (
          <>
            <dt>Detalhes privados</dt>
            <dd>{report.details}</dd>
          </>
        )}
        <dt>Registado em</dt>
        <dd>
          {new Date(report.createdAt).toLocaleString("pt-PT", {
            timeZone: "Europe/Lisbon",
          })}
        </dd>
        <dt>Identificador</dt>
        <dd>
          <code>{report.id}</code>
        </dd>
      </dl>
      <Link href="/">Registar outra perda</Link>
    </main>
  );
}
