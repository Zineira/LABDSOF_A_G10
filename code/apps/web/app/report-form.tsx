"use client";

import { useActionState } from "react";
import type { Space } from "@/lib/api";
import { reportLostItem } from "./actions";
import { LocationPicker } from "./location-picker";

export function ReportForm({ spaces }: { spaces: Space[] | null }) {
  const [state, formAction, pending] = useActionState(reportLostItem, {});

  return (
    <form action={formAction} className="panel" aria-labelledby="form-title">
      <h2 id="form-title" className="panel-bar">
        Ou usa o formulário
      </h2>
      <div className="panel-body report-form">
        <label htmlFor="description">O que perdeste?</label>
        <textarea
          id="description"
          name="description"
          rows={4}
          maxLength={500}
          required
          placeholder="Por exemplo: chaves com porta-chaves azul"
          aria-describedby={state.error ? "description-error" : undefined}
        />
        {state.error && (
          <p id="description-error" role="alert" className="error">
            {state.error}
          </p>
        )}
        <LocationPicker spaces={spaces} />
        <button type="submit" className="button" disabled={pending}>
          {pending ? "A guardar…" : "Registar perda"}
        </button>
      </div>
    </form>
  );
}
