"use client";

import { useActionState, useState } from "react";
import type { IdentityCheck } from "@/lib/api";
import { type DecisionFormState, decide } from "./actions";

type Props = {
  /** Com aviso, o código do caso; sem aviso, `null`, e decide-se pelo objeto. */
  caseCode: string | null;
  foundItemId: string;
};

const IDENTITY_OPTIONS: [IdentityCheck, string][] = [
  ["ISEP_CARD", "Cartão do ISEP"],
  ["ID_DOCUMENT", "Documento de identificação"],
  ["OTHER", "Outra forma"],
];

/**
 * A decisão sobre a posse (US-21): aprovar, com a forma como se confirmou a identidade,
 * ou rejeitar, com o motivo. Não há campo para o número do documento.
 *
 * Os campos são controlados para não se perderem se a api recusar a decisão: o React
 * limpa os campos não controlados depois de cada envio.
 */
export function DecisionForm({ caseCode, foundItemId }: Props) {
  const [state, formAction, pending] = useActionState<
    DecisionFormState,
    FormData
  >(decide, {});
  const [result, setResult] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [identityCheck, setIdentityCheck] = useState<IdentityCheck | null>(
    null,
  );
  const [reason, setReason] = useState("");

  return (
    <form
      action={formAction}
      className="panel case-decision"
      aria-labelledby="decision-title"
    >
      <h2 id="decision-title" className="panel-bar">
        Decisão sobre a posse
      </h2>
      <div className="panel-body decision-form">
        {caseCode ? (
          <input type="hidden" name="caseCode" value={caseCode} />
        ) : (
          <input type="hidden" name="foundItemId" value={foundItemId} />
        )}

        <fieldset>
          <legend>A pessoa respondeu bem e a identidade foi confirmada?</legend>
          <label>
            <input
              type="radio"
              name="result"
              value="APPROVED"
              required
              checked={result === "APPROVED"}
              onChange={() => setResult("APPROVED")}
            />
            Sim: aprovar a posse
          </label>
          <label>
            <input
              type="radio"
              name="result"
              value="REJECTED"
              checked={result === "REJECTED"}
              onChange={() => setResult("REJECTED")}
            />
            Não: rejeitar
          </label>
        </fieldset>

        {result === "APPROVED" && (
          <fieldset aria-describedby="identity-note">
            <legend>Como confirmaste a identidade?</legend>
            {IDENTITY_OPTIONS.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name="identityCheck"
                  value={value}
                  required
                  checked={identityCheck === value}
                  onChange={() => setIdentityCheck(value)}
                />
                {label}
              </label>
            ))}
            <p id="identity-note" className="muted">
              Basta o tipo: não se regista o número do documento.
            </p>
          </fieldset>
        )}

        {result === "REJECTED" && (
          <>
            <label htmlFor="rejectionReason">Motivo da rejeição</label>
            <textarea
              id="rejectionReason"
              name="rejectionReason"
              rows={2}
              maxLength={500}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby="rejectionReason-note"
              placeholder="Por exemplo: não soube dizer o que tinha dentro"
            />
            <p id="rejectionReason-note" className="muted">
              O objeto continua guardado. Não escrevas dados da pessoa.
            </p>
          </>
        )}

        {state.error && (
          <p role="alert" className="error">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          className="button"
          disabled={pending || result === null}
        >
          {pending
            ? "A registar…"
            : result === "REJECTED"
              ? "Rejeitar a posse"
              : "Aprovar a posse"}
        </button>
      </div>
    </form>
  );
}
