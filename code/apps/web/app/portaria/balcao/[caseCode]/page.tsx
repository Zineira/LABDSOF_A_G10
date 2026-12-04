import Link from "next/link";
import { getCase, getCategories } from "@/lib/api";
import { CaseView, DeskMessage } from "../case-view";

export const dynamic = "force-dynamic";

// US-20: o caso aberto pelo código do aviso.
export default async function CasePage({
  params,
}: PageProps<"/portaria/balcao/[caseCode]">) {
  const { caseCode } = await params;
  const [result, categories] = await Promise.all([
    getCase(caseCode),
    getCategories(),
  ]);

  if (result === "forbidden") {
    return (
      <DeskMessage>
        <p>Só os vigilantes da portaria podem abrir casos no balcão.</p>
      </DeskMessage>
    );
  }
  if (result === "not-found") {
    return (
      <DeskMessage>
        <p>Não há nenhum caso com o código «{caseCode}».</p>
        <div className="actions">
          <Link href="/portaria/balcao">Procurar outro código</Link>
        </div>
      </DeskMessage>
    );
  }

  return (
    <main className="page page-width">
      <p className="eyebrow">Caso {result.caseCode}</p>
      <h1 className="page-title">Caso no balcão</h1>
      <CaseView deskCase={result} categories={categories ?? []} />
      <div className="actions">
        <Link href="/portaria/balcao">Abrir outro caso</Link>
      </div>
    </main>
  );
}
