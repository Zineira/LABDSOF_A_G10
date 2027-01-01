"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormError } from "../form-error";
import { savePreferences } from "./actions";

/** Escolher como ser avisado (US-19). O aviso na aplicação sai sempre. */
export function PreferencesForm({ email }: { email: boolean }) {
  const [state, formAction, pending] = useActionState(savePreferences, {});

  // O botão fica desativado durante o envio e perde o foco: devolve-se depois de guardar.
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state.saved) button.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="panel preferences" aria-labelledby="preferences-title">
      <h2 id="preferences-title" className="panel-bar">
        Como queres ser avisado
      </h2>
      <fieldset className="panel-body preferences-form">
        <legend className="visually-hidden">Como queres ser avisado</legend>
        <label>
          <input
            type="radio"
            name="channel"
            value="email"
            defaultChecked={email}
          />
          Por email e aqui na aplicação
        </label>
        <label>
          <input
            type="radio"
            name="channel"
            value="app"
            defaultChecked={!email}
          />
          Só aqui na aplicação
        </label>
        <p className="muted">
          Quando houver uma possível correspondência para um objeto que perdeste,
          avisamos-te sempre aqui, mesmo com o email desligado.
        </p>
        <FormError state={state} />
        {state.saved && !pending && (
          <p role="status" className="muted">
            Preferência guardada.
          </p>
        )}
        <button
          ref={button}
          type="submit"
          className="button"
          disabled={pending}
        >
          {pending ? "A guardar…" : "Guardar"}
        </button>
      </fieldset>
    </form>
  );
}
