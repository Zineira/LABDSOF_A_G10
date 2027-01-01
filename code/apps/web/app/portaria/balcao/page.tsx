import Link from "next/link";
import { redirect } from "next/navigation";
import { sessionUser } from "@/lib/session";
import { DeskMessage } from "./case-view";

export const metadata = { title: "Balcão" };

export const dynamic = "force-dynamic";

// US-20: o vigilante abre o caso pelo código que a pessoa recebeu no aviso.
export default async function DeskPage({
  searchParams,
}: PageProps<"/portaria/balcao">) {
  const { code } = await searchParams;
  if (typeof code === "string" && code.trim()) {
    redirect(`/portaria/balcao/${encodeURIComponent(code.trim())}`);
  }

  // Só para escolher o ecrã: quem decide o acesso ao caso é a api.
  const user = await sessionUser();
  if (user?.role !== "GUARD") {
    return (
      <DeskMessage>
        <p>Só os vigilantes da portaria podem abrir casos no balcão.</p>
      </DeskMessage>
    );
  }

  return (
    <main className="page page-width">
      <h1 className="page-title">Balcão</h1>
      <form className="panel" aria-labelledby="case-title" method="get">
        <h2 id="case-title" className="panel-bar">
          Com aviso
        </h2>
        <div className="panel-body desk-search">
          <div className="field">
            <label htmlFor="code">Código do caso</label>
            <input
              id="code"
              name="code"
              required
              maxLength={32}
              autoComplete="off"
              placeholder="O código que a pessoa recebeu no aviso"
            />
          </div>
          <button type="submit" className="button">
            Abrir caso
          </button>
        </div>
      </form>
      <p className="muted desk-note">
        Sem aviso: procura o objeto no{" "}
        <Link href="/portaria/objetos">inventário</Link> a partir do que a
        pessoa descreve e abre o caso na página do objeto.
      </p>
    </main>
  );
}
