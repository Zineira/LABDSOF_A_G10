import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategories, getFoundItem } from "@/lib/api";
import { sessionUser } from "@/lib/session";

export const metadata = { title: "Objeto registado" };

const dateTime = (value: string) =>
  new Date(value).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" });

export default async function FoundItemPage({
  params,
}: PageProps<"/portaria/objetos/[id]">) {
  const { id } = await params;
  const [item, categories, user] = await Promise.all([
    getFoundItem(id),
    getCategories(),
    sessionUser(),
  ]);
  if (!item) {
    notFound();
  }
  const category =
    categories?.find((option) => option.id === item.category)?.name ??
    item.category;
  const { marks, contents, serialNumber } = item.privateDetails;

  return (
    <main className="page page-width">
      <h1 className="page-title">Objeto registado</h1>
      <p>Escreve este código na etiqueta do objeto:</p>
      <p className="custody-code">{item.custodyCode}</p>
      <dl className="record">
        <div>
          <dt>Categoria</dt>
          <dd>{category}</dd>
        </div>
        <div>
          <dt>Descrição</dt>
          <dd>{item.description}</dd>
        </div>
        {marks && (
          <div>
            <dt>Marcas</dt>
            <dd>{marks}</dd>
          </div>
        )}
        {contents && (
          <div>
            <dt>Conteúdo</dt>
            <dd>{contents}</dd>
          </div>
        )}
        {serialNumber && (
          <div>
            <dt>Número de série</dt>
            <dd>{serialNumber}</dd>
          </div>
        )}
        {item.location && (
          <div>
            <dt>Onde foi encontrado</dt>
            <dd>{item.location}</dd>
          </div>
        )}
        <div>
          <dt>Quando foi encontrado</dt>
          <dd>{dateTime(item.foundAt)}</dd>
        </div>
        <div>
          <dt>Guardado em</dt>
          <dd>{item.dropOffPoint.name}</dd>
        </div>
        <div>
          <dt>Registado em</dt>
          <dd>{dateTime(item.createdAt)}</dd>
        </div>
      </dl>
      <div className="actions">
        <Link href="/portaria/objetos/novo" className="button">
          Registar outro objeto
        </Link>
        {/* Sem aviso, o caso abre-se a partir do objeto (US-20). Só o vigilante. */}
        {user?.role === "GUARD" && (
          <Link href={`/portaria/balcao/sem-aviso/${item.id}`}>
            Abrir caso sem aviso
          </Link>
        )}
      </div>
    </main>
  );
}
