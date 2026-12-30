"use client";

import { type ReactNode, useActionState, useState } from "react";
import { cancelLostReport } from "../../actions";

/** «Cancelar registo» (US-07), com confirmação na própria página. */
export function CancelReport({
  id,
  children,
}: {
  id: string;
  /** As outras ações da linha («Editar»), escondidas durante a confirmação. */
  children?: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(
    cancelLostReport.bind(null, id),
    {},
  );

  return (
    <>
      {confirming ? (
        <form action={action}>
          <p>
            Cancelar este registo? Deixamos de procurar correspondências e não
            se pode voltar atrás.
          </p>
          <div className="actions">
            <button type="submit" className="button" disabled={pending}>
              {pending ? "A cancelar…" : "Sim, cancelar o registo"}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setConfirming(false)}
              disabled={pending}
            >
              Voltar
            </button>
          </div>
        </form>
      ) : (
        <div className="actions">
          {children}
          <button
            type="button"
            className="button"
            onClick={() => setConfirming(true)}
          >
            Cancelar registo
          </button>
        </div>
      )}
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
    </>
  );
}
