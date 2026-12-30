"use client";

import {
  type ReactNode,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { cancelLostReport } from "../../actions";
import { FormError } from "../../form-error";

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

  // O botão carregado desaparece: o foco passa para a pergunta e, ao voltar, para o
  // botão que a abriu (EV-04).
  const question = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (confirming) question.current?.focus();
    else if (wasConfirming.current) opener.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  return (
    <>
      {confirming ? (
        <form action={action}>
          <p ref={question} tabIndex={-1}>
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
            ref={opener}
            type="button"
            className="button"
            onClick={() => setConfirming(true)}
          >
            Cancelar registo
          </button>
        </div>
      )}
      <FormError state={state} />
    </>
  );
}
