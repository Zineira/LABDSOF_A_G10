import type { LostReportStatus } from "@/lib/api";

/** O estado de uma perda, como o dono o lê (US-06). */
export const STATUS_LABEL: Record<LostReportStatus, string> = {
  OPEN: "A procurar correspondências",
  POSSIBLE_MATCH: "Possível correspondência",
  RESOLVED: "Entregue",
  CANCELLED: "Cancelada",
  EXPIRED: "Expirada",
};
