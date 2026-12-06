"use client";

import { useActionState } from "react";
import { type DecisionState, decide } from "./actions";

// US-14: validar avisa o dono com o código do caso; rejeitar não avisa ninguém.
// O resultado aparece no topo da página (DecisionResult), que volta a carregar a lista.
export function DecisionForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<DecisionState, FormData>(
    decide,
    {},
  );

  return (
    <form action={action} className="decision">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`reason-${id}`}>
        Porque não corresponde?{" "}
        <span className="muted">(só para rejeitar)</span>
      </label>
      <input
        id={`reason-${id}`}
        name="reason"
        maxLength={500}
        placeholder="Por exemplo: cor diferente"
      />
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <div className="actions">
        <button
          type="submit"
          name="decision"
          value="validate"
          className="button"
          disabled={pending}
        >
          Validar e avisar o dono
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          className="link-button"
          disabled={pending}
        >
          Não corresponde
        </button>
      </div>
    </form>
  );
}
