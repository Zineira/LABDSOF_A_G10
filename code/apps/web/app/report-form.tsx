"use client";

import {
  type FormEvent,
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Space } from "@/lib/api";
import { editLostItem, reportLostItem } from "./actions";
import { FormError } from "./form-error";
import { LocationPicker } from "./location-picker";
import { type LostForm, type LostFormValues, readLostForm } from "./lost-form";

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

  const kept = String(formData.get("keepInterval") ?? "");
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
    when: kept
      ? "o período já registado"
      : `${date}/${month}/${year}, ${hours}`,
  };
}

/**
 * O formulário da perda (US-31): a alternativa ao assistente, com os mesmos campos.
 * A pessoa revê um resumo antes de gravar. Serve também para editar (US-07).
 */
export function ReportForm({
  spaces,
  today,
  editing,
}: {
  spaces: Space[] | null;
  /** O dia de hoje em Lisboa ("2026-12-04"), vindo do servidor. */
  today: string;
  editing?: { id: string; values: LostFormValues };
}) {
  const [state, formAction, pending] = useActionState(
    editing ? editLostItem.bind(null, editing.id) : reportLostItem,
    {},
  );
  const values = editing?.values;
  // Perda de vários dias: enquanto se mantém o período, o dia e as horas não contam.
  const [keepInterval, setKeepInterval] = useState(!!values?.keepInterval);
  const formRef = useRef<HTMLFormElement>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [checkError, setCheckError] = useState<string>();
  // «Rever» e «Alterar» trocam o formulário pelo resumo: o foco vai para o que apareceu.
  const summaryText = useRef<HTMLParagraphElement>(null);
  const firstField = useRef<HTMLTextAreaElement>(null);
  const reviewing = summary !== null;
  const wasReviewing = useRef(false);
  useEffect(() => {
    if (reviewing) summaryText.current?.focus();
    else if (wasReviewing.current) firstField.current?.focus();
    wasReviewing.current = reviewing;
  }, [reviewing]);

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
      id="formulario"
      ref={formRef}
      onSubmit={submit}
      className="panel"
      aria-labelledby="form-title"
    >
      <h2 id="form-title" className="panel-bar">
        {editing ? "Corrige o que registaste" : "Ou usa o formulário"}
      </h2>
      <div className="panel-body report-form">
        <div className="report-fields" hidden={reviewing}>
          <label htmlFor="description">O que perdeste?</label>
          <textarea
            ref={firstField}
            id="description"
            name="description"
            rows={4}
            maxLength={500}
            required
            defaultValue={values?.description}
            placeholder="Por exemplo: chaves com porta-chaves azul"
          />

          <LocationPicker spaces={spaces} initial={values} />

          {values?.keepInterval && (
            <label className="room">
              <input
                type="checkbox"
                name="keepInterval"
                value={values.keepInterval}
                checked={keepInterval}
                onChange={(e) => setKeepInterval(e.target.checked)}
              />
              Manter o período de vários dias já registado (desmarca para
              escolher um dia)
            </label>
          )}
          <label htmlFor="lost-date">Quando o perdeste?</label>
          <input
            id="lost-date"
            name="lostDate"
            type="date"
            required
            disabled={keepInterval}
            max={today}
            defaultValue={values?.lostDate ?? today}
          />
          <fieldset className="time-range" disabled={keepInterval}>
            <legend>Se souberes, entre que horas. Pode ser aproximado.</legend>
            <label htmlFor="from-time">
              Entre<span className="visually-hidden"> (hora de início)</span>
            </label>
            <input
              id="from-time"
              name="fromTime"
              type="time"
              defaultValue={values?.fromTime}
            />
            <label htmlFor="to-time">
              e<span className="visually-hidden"> (hora de fim)</span>
            </label>
            <input
              id="to-time"
              name="toTime"
              type="time"
              defaultValue={values?.toTime}
            />
          </fieldset>

          <label htmlFor="details">Mais detalhes (opcional)</label>
          <textarea
            id="details"
            name="details"
            rows={2}
            maxLength={500}
            defaultValue={values?.details}
            placeholder="Cor, marca, autocolantes, o que tinha dentro"
          />

          <button type="button" className="button" onClick={review}>
            Rever
          </button>
        </div>

        {summary && (
          <div className="report-summary">
            <p ref={summaryText} tabIndex={-1}>
              Confirma os dados antes de {editing ? "guardar" : "registar"}:
            </p>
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
                {pending
                  ? "A guardar…"
                  : editing
                    ? "Confirmar e guardar"
                    : "Confirmar e registar"}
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

        {checkError ? (
          <p role="alert" className="error">
            {checkError}
          </p>
        ) : (
          <FormError state={state} />
        )}
      </div>
    </form>
  );
}
