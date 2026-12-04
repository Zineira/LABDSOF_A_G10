"use server";

import { redirect } from "next/navigation";
import { type IdentityCheck, decideOwnership } from "@/lib/api";

export type DecisionFormState = { error?: string };

const IDENTITY_CHECKS: IdentityCheck[] = ["ISEP_CARD", "ID_DOCUMENT", "OTHER"];

/**
 * O vigilante aprova ou rejeita a posse (US-21). Depois de registada, volta à página
 * do caso, que mostra o resultado e o estado novo do objeto.
 */
export async function decide(
  _prev: DecisionFormState,
  formData: FormData,
): Promise<DecisionFormState> {
  const caseCode = String(formData.get("caseCode") ?? "") || undefined;
  const foundItemId = String(formData.get("foundItemId") ?? "") || undefined;
  const result = formData.get("result");
  const identityCheck = String(formData.get("identityCheck") ?? "");
  const rejectionReason = String(formData.get("rejectionReason") ?? "").trim();

  if (result !== "APPROVED" && result !== "REJECTED") {
    return { error: "Escolhe se aprovas ou rejeitas a posse." };
  }
  if (
    result === "APPROVED" &&
    !IDENTITY_CHECKS.includes(identityCheck as IdentityCheck)
  ) {
    return { error: "Indica como confirmaste a identidade." };
  }
  if (result === "REJECTED" && !rejectionReason) {
    return { error: "Escreve o motivo da rejeição." };
  }

  try {
    const decided = await decideOwnership({
      // Com aviso, o código do caso; sem aviso, o objeto (balcao.md).
      ...(caseCode ? { caseCode } : { foundItemId }),
      result,
      ...(result === "APPROVED"
        ? { identityCheck: identityCheck as IdentityCheck }
        : { rejectionReason }),
    });
    if ("error" in decided) {
      return { error: decided.error };
    }
  } catch {
    return { error: "Não foi possível registar a decisão. Tenta novamente." };
  }

  const page = caseCode
    ? `/portaria/balcao/${encodeURIComponent(caseCode)}`
    : `/portaria/balcao/sem-aviso/${encodeURIComponent(foundItemId ?? "")}`;
  redirect(
    `${page}?decisao=${result === "APPROVED" ? "aprovada" : "rejeitada"}`,
  );
}
