import Link from "next/link";
import { getCase, getCategories, listFoundItemPhotos } from "@/lib/api";
import { CaseView, DeskMessage, decisionResult } from "../case-view";

export const dynamic = "force-dynamic";

// US-20: o caso aberto pelo código do aviso. US-21: a decisão sobre a posse.
export default async function CasePage({
  params,
  searchParams,
}: PageProps<"/portaria/balcao/[caseCode]">) {
  const { caseCode } = await params;
  // Depois de uma decisão, a página volta com o resultado no endereço.
  const decided = decisionResult((await searchParams).decisao);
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

  const photos = await listFoundItemPhotos(result.foundItem.id);

  return (
    <main className="page page-width">
      <p className="eyebrow">Caso {result.caseCode}</p>
      <h1 className="page-title">Caso no balcão</h1>
      <CaseView
        deskCase={result}
        categories={categories ?? []}
        photos={photos}
        decided={decided}
      />
      <div className="actions">
        <Link href="/portaria/balcao">Abrir outro caso</Link>
      </div>
    </main>
  );
}
