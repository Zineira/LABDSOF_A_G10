// Só é usado no servidor Next.js: o browser nunca fala diretamente com a API.
const API_URL = process.env.API_URL ?? "http://localhost:3001";

export type LostItemReport = {
  id: string;
  description: string;
  location: string | null;
  timeDescription: string | null;
  details: string | null;
  createdAt: string;
};

/** O que o assistente já sabe do objeto. A web guarda-o e devolve-o a cada mensagem. */
export type ChatDraft = {
  kind?: "lost" | "found";
  description?: string;
  location?: string;
  timeDescription?: string;
  details?: string;
  asking?: string;
};

export type ChatReply = {
  reply: string;
  draft: ChatDraft;
  usedAi: boolean;
  saved?: { kind: "lost" | "found"; id: string };
};

export async function sendChatMessage(
  message: string,
  draft: ChatDraft,
): Promise<ChatReply> {
  const res = await fetch(`${API_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, draft }),
  });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function createLostItem(
  description: string,
  location?: string,
): Promise<LostItemReport> {
  const res = await fetch(`${API_URL}/lost-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description, location }),
  });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function getLostItem(id: string): Promise<LostItemReport | null> {
  const res = await fetch(`${API_URL}/lost-items/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 400) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Um espaço do catálogo do ISEP (US-30). */
export type Space = { code: string; building: string; name: string };

/**
 * Os espaços do catálogo, através da api, que guarda uma cache. Devolve null se o
 * catálogo não estiver disponível: o formulário passa a aceitar texto livre.
 */
export async function getSpaces(): Promise<Space[] | null> {
  try {
    const res = await fetch(`${API_URL}/spaces`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json()) as Space[];
  } catch {
    return null;
  }
}
