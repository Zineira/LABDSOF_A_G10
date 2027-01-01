import Link from "next/link";
import { getSpaces } from "@/lib/api";
import { ChatBox } from "./chat/chat-box";
import { lisbonToday } from "./lost-form";
import { ReportForm } from "./report-form";

// A lista de salas vem do catálogo em cada pedido: não pode ficar fixa no build.
export const dynamic = "force-dynamic";

export default async function Home() {
  // Sem catálogo de espaços, o formulário aceita o local em texto livre (US-30).
  const spaces = await getSpaces();

  return (
    <main className="page page-width">
      <h1 className="page-title">Perdeste ou encontraste algo?</h1>
      <p className="home-intro">
        Conta ao assistente o que aconteceu ou{" "}
        <a href="#formulario">preenche o formulário</a>.
      </p>
      <div className="home-stack">
        <ChatBox />
        <ReportForm spaces={spaces} today={lisbonToday()} />
      </div>
      <div className="actions">
        <Link href="/entregar">Encontraste um objeto? Vê onde o entregar</Link>
      </div>
    </main>
  );
}
