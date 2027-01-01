/** Os estados de um objeto encontrado, como o vigilante os lê. */
export const STATUS_LABELS: Record<string, string> = {
  PENDING_CONFIRMATION: "À espera do vigilante",
  IN_CUSTODY: "Em custódia",
  IN_CONFIRMATION: "Em confirmação no balcão",
  HANDED_OVER: "Entregue ao dono",
  // Fim do prazo sem ser reclamado (US-25): falta o vigilante dar-lhe o destino.
  DONATED: "Para doação",
  DISCARDED: "Para descarte",
};
