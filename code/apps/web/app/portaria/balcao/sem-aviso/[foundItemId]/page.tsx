import Link from "next/link";
import { getCaseWithoutNotice, getCategories } from "@/lib/api";
import { CaseView, DeskMessage } from "../../case-view";

export const dynamic = "force-dynamic";

// US-20: sem aviso, o caso abre-se a partir de um objeto do inventário.
export default async function CaseWithoutNoticePage({
  params,
}: PageProps<"/portaria/balcao/sem-aviso/[foundItemId]">) {
  const { foundItemId } = await params;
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

  return (
    <main className="page page-width">
      <p className="eyebrow">Sem aviso</p>
      <h1 className="page-title">Caso no balcão</h1>
      <CaseView deskCase={result} categories={categories ?? []} />
      <div className="actions">
        <Link href="/portaria/objetos">Voltar ao inventário</Link>
      </div>
    </main>
  );
}
