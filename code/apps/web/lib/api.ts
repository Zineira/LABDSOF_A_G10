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
): Promise<LostItemReport> {
  const res = await fetch(`${API_URL}/lost-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description }),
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

/**
 * PROVISÓRIO, até ao login (US-01, ADR-007): todas as pessoas são o mesmo membro de
 * teste, o mesmo a quem a api envia os avisos enquanto as perdas não têm dono.
 * A US-01 troca isto pelo token do cookie de sessão.
 */
const CURRENT_USER_ID = process.env.DEMO_USER_ID ?? "test-member";
const asCurrentUser = { "X-User-Id": CURRENT_USER_ID };

export type AppNotification = {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

export async function listNotifications(): Promise<AppNotification[]> {
  const res = await fetch(`${API_URL}/me/notifications`, {
    headers: asCurrentUser,
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** `null` se a API não responder: o cabeçalho mostra-se na mesma, sem o contador. */
export async function countUnreadNotifications(): Promise<number | null> {
  try {
    const res = await fetch(`${API_URL}/me/notifications/unread-count`, {
      headers: asCurrentUser,
      cache: "no-store",
    });
    if (!res.ok) {
      return null;
    }
    const { unread } = (await res.json()) as { unread: number };
    return unread;
  } catch {
    return null;
  }
}

/** Abre uma notificação, o que a marca como lida. `null` se não existir ou não for minha. */
export async function openNotification(
  id: string,
): Promise<AppNotification | null> {
  const res = await fetch(
    `${API_URL}/me/notifications/${encodeURIComponent(id)}/read`,
    { method: "POST", headers: asCurrentUser },
  );
  if ([400, 403, 404].includes(res.status)) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}
