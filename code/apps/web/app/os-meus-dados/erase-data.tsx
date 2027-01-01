"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormError } from "../form-error";
import { eraseData, type EraseState } from "./actions";

const initial: EraseState = {};

/** «Apagar os meus dados» (US-04), com confirmação na própria página. */
export function EraseData() {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(eraseData, initial);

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
            Apagar os teus dados? Deixamos de procurar os objetos que perdeste e
            não se pode voltar atrás.
          </p>
          <div className="actions">
            <button type="submit" className="button" disabled={pending}>
              {pending ? "A apagar…" : "Sim, apagar os meus dados"}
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
          <button
            ref={opener}
            type="button"
            className="button"
            onClick={() => setConfirming(true)}
          >
            Apagar os meus dados
          </button>
        </div>
      )}
      <FormError state={state} />
    </>
  );
}
