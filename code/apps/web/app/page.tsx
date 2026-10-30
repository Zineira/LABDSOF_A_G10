import Link from "next/link";
import { ReportForm } from "./report-form";

export default function Home() {
  return (
    <main>
      <h1>Lost&amp;Found ISEP</h1>
      <p>
        Walking skeleton: este formulário atravessa a aplicação web, a API e a
        base de dados.
      </p>
      <ReportForm />
      <p>
        Perdeste ou encontraste algo?{" "}
        <Link href="/chat">Fala com o assistente</Link>
      </p>
    </main>
  );
}
