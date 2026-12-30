"use client";

import { useEffect, useRef } from "react";

/**
 * O erro de um formulário que o servidor recusou. O botão fica desativado durante o envio
 * e perde o foco; sem isto, quem usa o teclado voltava ao início da página (EV-04).
 */
export function FormError({ state }: { state: { error?: string } }) {
  const ref = useRef<HTMLParagraphElement>(null);

  // Cada envio devolve um `state` novo: o mesmo erro duas vezes volta a receber o foco.
  useEffect(() => {
    if (state.error) ref.current?.focus();
  }, [state]);

  if (!state.error) return null;
  return (
    <p ref={ref} role="alert" tabIndex={-1} className="error">
      {state.error}
    </p>
  );
}
