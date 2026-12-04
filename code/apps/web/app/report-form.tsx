"use client";

import {
  type FormEvent,
  startTransition,
  useActionState,
  useRef,
  useState,
} from "react";
import type { Space } from "@/lib/api";
import { reportLostItem } from "./actions";
import { LocationPicker } from "./location-picker";
import { type LostForm, readLostForm } from "./lost-form";

type Summary = {
  description: string;
  details?: string;
  where: string;
  when: string;
};

/** O resumo que a pessoa confirma antes de gravar, com os nomes das salas. */
function summarize(
  formData: FormData,
  form: LostForm,
  spaces: Space[] | null,
): Summary {
  const names = new Map(spaces?.map((space) => [space.code, space.name]));
  const building = String(formData.get("building") ?? "");
  const where = form.locations
    .map(
      (code) =>
        names.get(code) ?? (code === building ? `Bloco ${building}` : code),
    )
    .join(", ");

  const day = String(formData.get("lostDate"));
  const fromTime = String(formData.get("fromTime") ?? "");
  const toTime = String(formData.get("toTime") ?? "");
  const [year, month, date] = day.split("-");
  const hours =
    fromTime && toTime
      ? `entre as ${fromTime} e as ${toTime}`
      : fromTime
        ? `a partir das ${fromTime}`
        : toTime
          ? `até às ${toTime}`
          : "a qualquer hora";

  return {
    description: form.description,
    details: form.details,
    where: form.approximateLocation ? `${where} (aproximado)` : where,
    when: `${date}/${month}/${year}, ${hours}`,
  };
}

/**
 * O formulário da perda (US-31): a alternativa ao assistente, com os mesmos campos.
 * A pessoa revê um resumo antes de gravar.
 */
export function ReportForm({
  spaces,
  today,
}: {
  spaces: Space[] | null;
  /** O dia de hoje em Lisboa ("2026-12-04"), vindo do servidor. */
  today: string;
}) {
  const [state, formAction, pending] = useActionState(reportLostItem, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [checkError, setCheckError] = useState<string>();
  const error = checkError ?? state.error;

  function review() {
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;
    const formData = new FormData(form);
    const result = readLostForm(formData);
    if (!result.ok) {
      setCheckError(result.error);
      return;
    }
    setCheckError(undefined);
    setSummary(summarize(formData, result.value, spaces));
  }

  function edit() {
    setSummary(null);
  }

  // Sem o reset automático do React: se a api falhar, o que a pessoa escreveu fica.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="panel"
      aria-labelledby="form-title"
    >
      <h2 id="form-title" className="panel-bar">
        Ou usa o formulário
      </h2>
      <div className="panel-body report-form">
        <div className="report-fields" hidden={summary !== null}>
          <label htmlFor="description">O que perdeste?</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={500}
            required
            placeholder="Por exemplo: chaves com porta-chaves azul"
          />

          <LocationPicker spaces={spaces} />

          <label htmlFor="lost-date">Quando o perdeste?</label>
          <input
            id="lost-date"
            name="lostDate"
            type="date"
            required
            max={today}
            defaultValue={today}
          />
          <fieldset className="time-range">
            <legend>Se souberes, entre que horas. Pode ser aproximado.</legend>
            <label htmlFor="from-time">Entre</label>
            <input id="from-time" name="fromTime" type="time" />
            <label htmlFor="to-time">e</label>
            <input id="to-time" name="toTime" type="time" />
          </fieldset>

          <label htmlFor="details">Mais detalhes (opcional)</label>
          <textarea
            id="details"
            name="details"
            rows={2}
            maxLength={500}
            placeholder="Cor, marca, autocolantes, o que tinha dentro"
          />

          <button type="button" className="button" onClick={review}>
            Rever
          </button>
        </div>

        {summary && (
          <div className="report-summary">
            <p>Confirma os dados antes de registar:</p>
            <dl className="record">
              <div>
                <dt>Objeto</dt>
                <dd>{summary.description}</dd>
              </div>
              <div>
                <dt>Onde</dt>
                <dd>{summary.where}</dd>
              </div>
              <div>
                <dt>Quando</dt>
                <dd>{summary.when}</dd>
              </div>
              {summary.details && (
                <div>
                  <dt>Detalhes</dt>
                  <dd>{summary.details}</dd>
                </div>
              )}
            </dl>
            <div className="actions">
              <button type="submit" className="button" disabled={pending}>
                {pending ? "A guardar…" : "Confirmar e registar"}
              </button>
              <button
                type="button"
                className="button"
                onClick={edit}
                disabled={pending}
              >
                Alterar
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
