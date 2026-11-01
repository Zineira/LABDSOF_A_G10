"use client";

import Link from "next/link";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="page page-width">
      <p className="eyebrow">Erro</p>
      <h1 className="page-title">Algo correu mal</h1>
      <p className="muted">
        Não foi possível mostrar esta página. A API pode estar em baixo ou a
        arrancar.
      </p>
      <div className="actions">
        <button type="button" className="button" onClick={() => retry()}>
          Tentar novamente
        </button>
        <Link href="/">Voltar ao início</Link>
      </div>
    </main>
  );
}
