"use server";

import { redirect } from "next/navigation";
import {
  type IdentityCheck,
  decideOwnership,
  registerHandover,
} from "@/lib/api";

export type DecisionFormState = { error?: string };

const IDENTITY_CHECKS: IdentityCheck[] = ["ISEP_CARD", "ID_DOCUMENT", "OTHER"];

/** O caso do formulário: com aviso, o código; sem aviso, o objeto. */
function caseOf(formData: FormData) {
  return {
    caseCode: String(formData.get("caseCode") ?? "") || undefined,
    foundItemId: String(formData.get("foundItemId") ?? "") || undefined,
  };
}

/** A página do caso, para onde se volta com o resultado no endereço. */
function casePage({ caseCode, foundItemId }: ReturnType<typeof caseOf>) {
  return caseCode
    ? `/portaria/balcao/${encodeURIComponent(caseCode)}`
    : `/portaria/balcao/sem-aviso/${encodeURIComponent(foundItemId ?? "")}`;
}

/**
 * O vigilante aprova ou rejeita a posse (US-21). Depois de registada, volta à página
 * do caso, que mostra o resultado e o estado novo do objeto.
 */
export async function decide(
  _prev: DecisionFormState,
  formData: FormData,
): Promise<DecisionFormState> {
  const { caseCode, foundItemId } = caseOf(formData);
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

  redirect(
    `${casePage({ caseCode, foundItemId })}?decisao=${result === "APPROVED" ? "aprovada" : "rejeitada"}`,
  );
}

/**
 * O vigilante regista a entrega de uma posse aprovada (US-24). Depois, volta à página
 * do caso, que mostra o objeto entregue.
 */
export async function handOver(
  _prev: DecisionFormState,
  formData: FormData,
): Promise<DecisionFormState> {
  const confirmationId = String(formData.get("confirmationId") ?? "");
  if (!confirmationId) {
    return { error: "Falta a posse aprovada. Recarrega o caso." };
  }

  try {
    const handedOver = await registerHandover(confirmationId);
    if ("error" in handedOver) {
      return { error: handedOver.error };
    }
  } catch {
    return { error: "Não foi possível registar a entrega. Tenta novamente." };
  }

  redirect(`${casePage(caseOf(formData))}?decisao=entregue`);
}
