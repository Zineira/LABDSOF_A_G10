import type { IdentityCheck } from "@/lib/api";

/** Como o vigilante confirmou a identidade, como se lê no ecrã (US-21). */
export const IDENTITY_LABELS: Record<IdentityCheck, string> = {
  ISEP_CARD: "Cartão do ISEP",
  ID_DOCUMENT: "Documento de identificação",
  OTHER: "Outra forma",
};
