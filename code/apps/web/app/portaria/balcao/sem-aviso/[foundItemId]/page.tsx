import Link from "next/link";
import { getCaseWithoutNotice, getCategories, listFoundItemPhotos } from "@/lib/api";
import { CaseView, DeskMessage, decisionResult } from "../../case-view";

export const dynamic = "force-dynamic";

// US-20: sem aviso, o caso abre-se a partir de um objeto do inventário.
// US-21: a decisão sobre a posse.
export default async function CaseWithoutNoticePage({
  params,
  searchParams,
}: PageProps<"/portaria/balcao/sem-aviso/[foundItemId]">) {
  const { foundItemId } = await params;
  // Depois de uma decisão, a página volta com o resultado no endereço.
  const decided = decisionResult((await searchParams).decisao);
  const [result, categories] = await Promise.all([
    getCaseWithoutNotice(foundItemId),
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
        <p>Este objeto não existe.</p>
        <div className="actions">
          <Link href="/portaria/objetos">Voltar ao inventário</Link>
        </div>
      </DeskMessage>
    );
  }

  const photos = await listFoundItemPhotos(result.foundItem.id);

  return (
    <main className="page page-width">
      <p className="eyebrow">Sem aviso</p>
      <h1 className="page-title">Caso no balcão</h1>
      <CaseView
        deskCase={result}
        categories={categories ?? []}
        photos={photos}
        decided={decided}
      />
      <div className="actions">
        <Link href="/portaria/objetos">Voltar ao inventário</Link>
      </div>
    </main>
  );
}
