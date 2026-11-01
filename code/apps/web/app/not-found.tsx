import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page page-width">
      <p className="eyebrow">404</p>
      <h1 className="page-title">Página não encontrada</h1>
      <p className="muted">
        Confirma o endereço. Se vieste de um registo, o identificador pode
        estar incompleto.
      </p>
      <div className="actions">
        <Link href="/" className="button">
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
