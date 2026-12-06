import Link from "next/link";
import { type DropOffPoint, getDropOffPoints } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata = { title: "Onde entregar · Lost&Found ISEP" };

// US-32: quem encontrou um objeto vê onde e a que horas o pode entregar, sem login.
export default async function DropOffPointsPage() {
  // Se a api não responder, a página abre na mesma, com uma mensagem.
  const points: DropOffPoint[] | null = await getDropOffPoints().catch(
    () => null,
  );

  return (
    <main className="page page-width">
      <p className="eyebrow">Encontraste um objeto?</p>
      <h1 className="page-title">Onde entregar</h1>
      <p>
        Entrega o objeto num destes locais. O vigilante regista-o e cola-lhe uma
        etiqueta com o código de custódia. Quando aparecer o dono, é avisado
        para o ir buscar.
      </p>
      {points === null ? (
        <p className="muted">
          De momento não conseguimos mostrar os locais de entrega. Tenta mais
          tarde ou dirige-te à portaria do edifício H, aberta todos os dias.
        </p>
      ) : points.length === 0 ? (
        <p className="muted">
          De momento não há locais de entrega. Tenta mais tarde.
        </p>
      ) : (
        <dl className="record">
          {points.map((point) => (
            <div key={point.id}>
              <dt>{point.name}</dt>
              <dd>{point.openingHours}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="actions">
        <Link href="/">Voltar ao início</Link>
      </div>
    </main>
  );
}
