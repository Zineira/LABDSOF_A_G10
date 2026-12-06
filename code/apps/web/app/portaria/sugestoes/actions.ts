"use server";

import { redirect } from "next/navigation";
import { decideMatchSuggestion } from "@/lib/api";

export type DecisionState = { error?: string };

/**
 * Depois de decidir, a página volta com o resultado no endereço. Assim a lista vem
 * atualizada e a confirmação aparece por cima dela, em vez de desaparecer com o
 * cartão da sugestão (#226).
 */
export async function decide(
  _prev: DecisionState,
  formData: FormData,
): Promise<DecisionState> {
  const id = String(formData.get("id") ?? "");
  const decision =
    formData.get("decision") === "reject" ? "reject" : "validate";
  const reason = String(formData.get("reason") ?? "").trim() || undefined;
  if (decision === "reject" && !reason) {
    return {
      error: "Diz porque não corresponde: ajuda a melhorar as sugestões.",
    };
  }
  let result: Awaited<ReturnType<typeof decideMatchSuggestion>>;
  try {
    result = await decideMatchSuggestion(id, decision, reason);
  } catch {
    return { error: "Não foi possível guardar a decisão. Tenta novamente." };
  }
  if ("error" in result) {
    return { error: result.error };
  }
  // O redirect lança: fica fora do try para não ser tratado como erro.
  redirect(
    result.status === "VALIDATED" && result.caseCode
      ? `/portaria/sugestoes?validada=${encodeURIComponent(result.caseCode)}`
      : result.status === "VALIDATED"
        ? "/portaria/sugestoes"
        : "/portaria/sugestoes?rejeitada=1",
  );
}
