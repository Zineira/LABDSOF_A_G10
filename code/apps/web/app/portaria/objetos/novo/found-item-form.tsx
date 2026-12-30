"use client";

import { type FormEvent, startTransition, useActionState } from "react";
import type { DropOffPoint, Option } from "@/lib/api";
import { type FoundItemFormState, registerItem } from "../actions";
import { FormError } from "../../../form-error";

type Props = { categories: Option[]; dropOffPoints: DropOffPoint[] };

export function FoundItemForm({ categories, dropOffPoints }: Props) {
  const [state, formAction, pending] = useActionState(
    (prev: FoundItemFormState, formData: FormData) => {
      // O campo datetime-local vem sem fuso: converte-se no browser, que sabe a hora local.
      const foundAt = String(formData.get("foundAt") ?? "");
      if (foundAt) formData.set("foundAt", new Date(foundAt).toISOString());
      return registerItem(prev, formData);
    },
    {},
  );

  // Sem o reset automático do React: se a api recusar, o que o vigilante escreveu fica.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={submit} className="panel" aria-labelledby="found-title">
      <h2 id="found-title" className="panel-bar">
        Objeto entregue na portaria
      </h2>
      <div className="panel-body report-form">
        <label htmlFor="category">Categoria</label>
        <select id="category" name="category" required defaultValue="">
          <option value="" disabled>
            Escolhe uma categoria
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <label htmlFor="description">Descrição</label>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={500}
          required
          aria-describedby="description-note"
          placeholder="Por exemplo: carregador branco de portátil"
        />
        <p id="description-note" className="muted">
          A descrição é pública: vai para a correspondência com a IA. Escreve só
          o que se vê do objeto. Marcas, conteúdo e nomes vão nos campos
          privados.
        </p>

        <p id="private-note" className="muted">
          Os três campos seguintes são privados: só os vigilantes os veem.
          Servem para confirmar o dono no balcão e nunca são enviados à IA.
        </p>

        <label htmlFor="marks">Marcas (privado)</label>
        <input
          id="marks"
          name="marks"
          maxLength={500}
          aria-describedby="private-note"
          placeholder="Por exemplo: risco no cabo, autocolante azul"
        />

        <label htmlFor="contents">Conteúdo (privado)</label>
        <input
          id="contents"
          name="contents"
          maxLength={500}
          aria-describedby="private-note"
          placeholder="Por exemplo: cartão de estudante e duas chaves"
        />

        <label htmlFor="serialNumber">Número de série (privado)</label>
        <input
          id="serialNumber"
          name="serialNumber"
          maxLength={100}
          aria-describedby="private-note"
        />

        <label htmlFor="location">Onde foi encontrado</label>
        <input
          id="location"
          name="location"
          maxLength={500}
          placeholder="Por exemplo: B201 ou bar do edifício F"
        />

        <label htmlFor="foundAt">Quando foi encontrado</label>
        <input id="foundAt" name="foundAt" type="datetime-local" required />

        <label htmlFor="dropOffPointId">Onde fica guardado</label>
        <select id="dropOffPointId" name="dropOffPointId" required>
          {dropOffPoints.map((point) => (
            <option key={point.id} value={point.id}>
              {point.name}
            </option>
          ))}
        </select>

        <label htmlFor="handedInByEmail">Email de quem entregou (opcional)</label>
        <input
          id="handedInByEmail"
          name="handedInByEmail"
          type="email"
          aria-describedby="handedInByEmail-note"
        />
        <p id="handedInByEmail-note" className="muted">
          Só se a pessoa quiser ficar registada, para o dono lhe poder agradecer.
        </p>

        <FormError state={state} />
        <button type="submit" className="button" disabled={pending}>
          {pending ? "A registar…" : "Registar objeto"}
        </button>
      </div>
    </form>
  );
}
