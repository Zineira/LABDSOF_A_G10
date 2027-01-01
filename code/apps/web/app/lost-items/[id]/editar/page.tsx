import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLostItem, getSpaces, listMyLostItems } from "@/lib/api";
import { lisbonToday, toFormValues } from "../../../lost-form";
import { ReportForm } from "../../../report-form";

export const metadata = { title: "Editar a perda" };

/** Editar uma perda que ainda está a ser procurada (US-07). */
export default async function EditLostItemPage({
  params,
}: PageProps<"/lost-items/[id]/editar">) {
  const { id } = await params;
  const report = await getLostItem(id);
  const mine = (await listMyLostItems()).some((r) => r.id === report?.id);
  if (!report || !mine) {
    notFound();
  }
  if (report.status !== "OPEN") {
    redirect(`/lost-items/${report.id}`);
  }

  const spaces = await getSpaces();
  const today = lisbonToday();

  return (
    <main className="page page-width">
      <h1 className="page-title">Editar a perda</h1>
      <ReportForm
        spaces={spaces}
        today={today}
        editing={{
          id: report.id,
          values: toFormValues(report, spaces, today),
        }}
      />
      <div className="actions">
        <Link href={`/lost-items/${report.id}`}>Voltar sem guardar</Link>
      </div>
    </main>
  );
}
