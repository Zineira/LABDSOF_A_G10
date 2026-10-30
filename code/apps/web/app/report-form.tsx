"use client";

import { useActionState } from "react";
import { reportLostItem } from "./actions";

export function ReportForm() {
  const [state, formAction, pending] = useActionState(reportLostItem, {});

  return (
    <form action={formAction}>
      <label htmlFor="description">O que perdeste?</label>
      <textarea
        id="description"
        name="description"
        rows={4}
        maxLength={500}
        required
        aria-describedby={state.error ? "description-error" : undefined}
      />
      {state.error && (
        <p id="description-error" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? "A guardar…" : "Registar perda"}
      </button>
    </form>
  );
}
