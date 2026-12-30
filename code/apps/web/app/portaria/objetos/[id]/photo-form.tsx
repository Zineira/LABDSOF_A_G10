"use client";

import { useActionState, useRef } from "react";
import { addPhoto, type PhotoFormState } from "../actions";

/** Junta uma foto ao objeto (US-08.2). No telemóvel, abre a câmara traseira. */
export function PhotoForm({ foundItemId }: { foundItemId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (prev: PhotoFormState, formData: FormData) => {
      const next = await addPhoto(foundItemId, prev, formData);
      if (!next.error) form.current?.reset();
      return next;
    },
    {},
  );

  return (
    <form ref={form} action={formAction} className="photo-form">
      <label htmlFor="photo">Juntar uma foto</label>
      <input
        id="photo"
        name="photo"
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        required
        aria-describedby="photo-note"
      />
      <p id="photo-note" className="muted">
        JPEG ou PNG, até 5 MB e até 5 fotos. Só os vigilantes as veem, e nunca
        são enviadas à IA. A localização da câmara é apagada.
      </p>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? "A enviar…" : "Juntar foto"}
      </button>
    </form>
  );
}
