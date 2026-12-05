"use client";

import { useActionState } from "react";
import { type DecisionFormState, handOver } from "./actions";

type Props = {
  /** A posse aprovada que se entrega. */
  confirmationId: string;
  /** Para voltar à página do caso: com aviso, o código; sem aviso, o objeto. */
  caseCode: string | null;
  foundItemId: string;
};

/** Registar a entrega da posse aprovada (US-24). Quem entrega vem da sessão. */
export function HandoverForm({ confirmationId, caseCode, foundItemId }: Props) {
  const [state, formAction, pending] = useActionState<
    DecisionFormState,
    FormData
  >(handOver, {});

  return (
    <form action={formAction} className="decision-form">
      <input type="hidden" name="confirmationId" value={confirmationId} />
      {caseCode ? (
        <input type="hidden" name="caseCode" value={caseCode} />
      ) : (
        <input type="hidden" name="foundItemId" value={foundItemId} />
      )}
      <p className="muted">
        Dá o objeto à pessoa e regista a entrega. Fica registado quem entregou e
        quando, e o caso fecha.
      </p>
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "A registar…" : "Registar a entrega"}
      </button>
    </form>
  );
}
