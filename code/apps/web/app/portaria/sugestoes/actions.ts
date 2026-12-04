"use server";

import { revalidatePath } from "next/cache";
import { decideMatchSuggestion } from "@/lib/api";

export type DecisionState = {
  error?: string;
  /** Depois de validar: o código do caso, que segue no aviso ao dono. */
  caseCode?: string;
  rejected?: boolean;
};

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
  try {
    const result = await decideMatchSuggestion(id, decision, reason);
    if ("error" in result) {
      return { error: result.error };
    }
    revalidatePath("/portaria/sugestoes");
    return result.status === "VALIDATED"
      ? { caseCode: result.caseCode }
      : { rejected: true };
  } catch {
    return { error: "Não foi possível guardar a decisão. Tenta novamente." };
  }
}
