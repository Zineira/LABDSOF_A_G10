"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * A mensagem depois de uma ação («Perda registada»). Recebe o foco ao aparecer: o botão
 * que a pessoa usou já não existe, e sem isto quem usa o teclado ou um leitor de ecrã
 * voltava ao início da página sem saber o resultado (EV-04).
 */
export function Notice({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return (
    <div ref={ref} role="status" tabIndex={-1} className="case-result">
      {children}
    </div>
  );
}
