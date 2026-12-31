import { headers as requestHeaders } from "next/headers";
import { redirect } from "next/navigation";
import type { LostForm } from "@/app/lost-form";
import { type SessionUser, sessionToken } from "./session";

// Só é usado no servidor Next.js: o browser nunca fala diretamente com a API.
const API_URL = process.env.API_URL ?? "http://localhost:3001";

/**
 * O IP de quem abriu a página, para o limite de pedidos por IP da api (US-23). Sem ele, a
 * api via todos os pedidos a virem da web, e o limite era o mesmo para todas as pessoas.
 */
async function withClientIp(init: RequestInit = {}): Promise<RequestInit> {
  const headers = new Headers(init.headers);
  const ip = (await requestHeaders()).get("x-forwarded-for");
  if (ip) headers.set("X-Forwarded-For", ip);
  return { ...init, headers };
}

/** A mensagem de um limite da api (409 ou 429), para mostrar à pessoa (US-23). */
export class LimitError extends Error {}

async function limitError(res: Response): Promise<LimitError> {
  const body = await res.json().catch(() => ({}));
  return new LimitError(
    typeof body.message === "string"
      ? body.message
      : "Demasiados pedidos. Tenta novamente daqui a pouco.",
  );
}

/**
 * Pedido à api com o token da sessão. Sem sessão, ou com ela expirada, a api
 * responde 401 e a pessoa vai para o login (US-01).
 */
async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await sessionToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(
    `${API_URL}${path}`,
    await withClientIp({ ...init, headers }),
  );
  if (res.status === 401) redirect("/login");
  return res;
}

export type LostReportStatus =
  | "OPEN"
  | "POSSIBLE_MATCH"
  | "RESOLVED"
  | "CANCELLED"
  | "EXPIRED";

export type LostItemReport = {
  id: string;
  status: LostReportStatus;
  description: string;
  /** Códigos de espaço (B201), só o edifício (B) ou texto livre. */
  locations: string[];
  approximateLocation: boolean;
  lostBetween: { from: string; to: string } | null;
  /** Local e hora em texto, só nos registos do assistente (até à US-05). */
  location: string | null;
  timeDescription: string | null;
  details: string | null;
  createdAt: string;
  updatedAt: string;
};

/** O que o dono vê das suas perdas (US-06). Nunca nada do objeto encontrado. */
export type MyLostReport = {
  id: string;
  status: LostReportStatus;
  description: string;
  locations: string[];
  approximateLocation: boolean;
  /** Só com uma possível correspondência. */
  caseCode: string | null;
  /** Onde e quando ir ao balcão, só com uma possível correspondência. */
  dropOffPoint: { name: string; openingHours: string } | null;
  createdAt: string;
  updatedAt: string;
};

/** As perdas de quem tem a sessão, as mais recentes primeiro (US-06). */
export async function listMyLostItems(): Promise<MyLostReport[]> {
  const res = await apiFetch("/me/lost-items", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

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
  const res = await apiFetch("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, draft }),
  });
  // 409: ao gravar a perda no fim da conversa, já tem o máximo de perdas abertas.
  if (res.status === 429 || res.status === 409) {
    throw await limitError(res);
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function createLostItem(form: LostForm): Promise<LostItemReport> {
  const res = await apiFetch("/lost-items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });
  if (res.status === 429 || res.status === 409) {
    throw await limitError(res);
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Corrige uma perda (US-07). `false` se já não estiver a ser procurada (409). */
export async function updateLostItem(
  id: string,
  form: LostForm,
): Promise<boolean> {
  const res = await apiFetch(`/lost-items/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });
  if (res.status === 409) return false;
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return true;
}

/** Cancela uma perda (US-07). Devolve a razão da api quando não se pode (409). */
export async function cancelLostItem(
  id: string,
): Promise<{ refused?: string }> {
  const res = await apiFetch(`/lost-items/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
  if (res.status === 409) {
    const { message } = (await res.json()) as { message: string };
    return { refused: message };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return {};
}

export async function getLostItem(id: string): Promise<LostItemReport | null> {
  const res = await apiFetch(`/lost-items/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 400) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Utilizadores de teste do login simulado, ou `null` se o login simulado estiver desligado. */
export async function getTestUsers(): Promise<SessionUser[] | null> {
  const res = await fetch(
    `${API_URL}/auth/test-users`,
    await withClientIp({ cache: "no-store" }),
  );
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function mockLogin(
  userId: string,
): Promise<{ token: string; expiresAt: string; user: SessionUser }> {
  const res = await fetch(
    `${API_URL}/auth/mock-login`,
    await withClientIp({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    }),
  );
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export type AppNotification = {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  readAt: string | null;
};

/** As notificações de quem tem a sessão (US-18). */
export async function listNotifications(): Promise<AppNotification[]> {
  const res = await apiFetch("/me/notifications", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** `null` sem sessão ou se a API não responder: o cabeçalho mostra-se na mesma, sem o contador. */
export async function countUnreadNotifications(): Promise<number | null> {
  const token = await sessionToken();
  if (!token) {
    return null;
  }
  try {
    const res = await fetch(
      `${API_URL}/me/notifications/unread-count`,
      await withClientIp({
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }),
    );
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
  const res = await apiFetch(
    `/me/notifications/${encodeURIComponent(id)}/read`,
    { method: "POST" },
  );
  if ([400, 403, 404].includes(res.status)) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Como o membro quer ser avisado (US-19): `email` falso é só na aplicação. */
export type NotificationPreferences = { email: boolean };

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const res = await apiFetch("/me/notification-preferences", {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function setNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const res = await apiFetch("/me/notification-preferences", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(preferences),
  });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export type Option = { id: string; name: string };
export type DropOffPoint = Option & { openingHours: string };

/** Só o vigilante os vê (FB-01). */
export type PrivateDetails = {
  marks?: string;
  contents?: string;
  serialNumber?: string;
};

/** Segue o esquema `FoundItem` do contrato da api. */
export type FoundItem = {
  id: string;
  custodyCode: string;
  status: string;
  /** ID da categoria, por exemplo "chaves". */
  category: string;
  description: string;
  location: string | null;
  foundAt: string;
  dropOffPoint: DropOffPoint;
  privateDetails: PrivateDetails;
  createdAt: string;
};

/** Segue o esquema `CreateFoundItem` do contrato da api. */
export type NewFoundItem = {
  category: string;
  description: string;
  location?: string;
  foundAt: string;
  dropOffPointId: string;
  privateDetails?: PrivateDetails;
  handedInByEmail?: string;
};

/** Categorias para o vigilante, ou `null` se a pessoa não tiver permissão (403). */
export async function getCategories(): Promise<Option[] | null> {
  const res = await apiFetch("/categories", { cache: "no-store" });
  if (res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function getDropOffPoints(): Promise<DropOffPoint[]> {
  const res = await fetch(
    `${API_URL}/drop-off-points`,
    await withClientIp({ cache: "no-store" }),
  );
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Regista um objeto (US-08.1). Num erro de validação, devolve a mensagem da api. */
export async function registerFoundItem(
  item: NewFoundItem,
): Promise<FoundItem | { error: string }> {
  const res = await apiFetch("/found-items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  if (res.status === 400) {
    const body = await res.json().catch(() => ({}));
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    return { error: message ?? "Verifica os campos do formulário." };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export type InventoryFilters = {
  status?: string;
  category?: string;
  dropOffPointId?: string;
  location?: string;
  from?: string;
  to?: string;
  code?: string;
};

/**
 * Inventário da portaria (US-26). `null` se a pessoa não tiver permissão (403);
 * `{ error }` se um filtro for inválido (400).
 */
export async function listFoundItems(
  filters: InventoryFilters,
): Promise<FoundItem[] | { error: string } | null> {
  const query = new URLSearchParams(
    Object.entries(filters).filter((entry): entry is [string, string] =>
      Boolean(entry[1]),
    ),
  );
  const res = await apiFetch(`/found-items?${query}`, { cache: "no-store" });
  if (res.status === 403) {
    return null;
  }
  if (res.status === 400) {
    const body = await res.json().catch(() => ({}));
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    return { error: message ?? "Verifica os filtros." };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** A perda como o vigilante a vê no balcão. `owner` fica `null` até a perda ter dono. */
export type DeskLostReport = {
  id: string;
  description: string;
  locations: string[];
  approximateLocation: boolean;
  lostBetween: { from: string; to: string } | null;
  location: string | null;
  timeDescription: string | null;
  details: string | null;
  createdAt: string;
  owner: { name: string } | null;
};

/** A posse aprovada de um objeto, à espera da entrega (US-24). */
export type DeskApproval = {
  id: string;
  caseCode: string | null;
  withoutNotice: boolean;
  identityCheck: IdentityCheck | null;
  createdAt: string;
};

/**
 * O caso aberto no balcão (US-20). Sem aviso, não tem código, sugestão nem perda.
 * `approval` é a posse aprovada do objeto, se houver, para registar a entrega.
 */
export type DeskCase = {
  caseCode: string | null;
  suggestionId: string | null;
  withoutNotice: boolean;
  lostReport: DeskLostReport | null;
  foundItem: FoundItem & { version: number };
  questions: string[];
  approval: DeskApproval | null;
};

/** O caso, `"not-found"` se não existir, ou `"forbidden"` se quem pede não for vigilante. */
export type DeskCaseResult = DeskCase | "not-found" | "forbidden";

async function readCase(res: Response): Promise<DeskCaseResult> {
  if (res.status === 403) {
    return "forbidden";
  }
  if (res.status === 404 || res.status === 400) {
    return "not-found";
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Abre o caso pelo código que vem no aviso (US-20). */
export async function getCase(caseCode: string): Promise<DeskCaseResult> {
  const res = await apiFetch(`/cases/${encodeURIComponent(caseCode)}`, {
    cache: "no-store",
  });
  return readCase(res);
}

/** Abre o caso sem aviso, a partir de um objeto do inventário (US-20). */
export async function getCaseWithoutNotice(
  foundItemId: string,
): Promise<DeskCaseResult> {
  const res = await apiFetch(
    `/cases/without-notice/${encodeURIComponent(foundItemId)}`,
    { cache: "no-store" },
  );
  return readCase(res);
}

/** Como o vigilante confirmou a identidade (US-21): só o tipo, nunca o número. */
export type IdentityCheck = "ISEP_CARD" | "ID_DOCUMENT" | "OTHER";

/** A decisão sobre a posse (US-21): com aviso, o código do caso; sem aviso, o objeto. */
export type DeskDecision = {
  caseCode?: string;
  foundItemId?: string;
  result: "APPROVED" | "REJECTED";
  identityCheck?: IdentityCheck;
  rejectionReason?: string;
};

export type DeskConfirmation = {
  id: string;
  foundItemId: string;
  lostReportId: string | null;
  suggestionId: string | null;
  caseCode: string | null;
  withoutNotice: boolean;
  status: "APPROVED" | "REJECTED" | "HANDED_OVER";
  rejectionReason: string | null;
  identityCheck: IdentityCheck | null;
  createdAt: string;
  handedOverAt: string | null;
};

/**
 * Regista a decisão sobre a posse (US-21). Se a api a recusar, devolve a mensagem
 * para o vigilante.
 */
export async function decideOwnership(
  decision: DeskDecision,
): Promise<DeskConfirmation | { error: string }> {
  const res = await apiFetch("/desk-confirmations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(decision),
  });
  if (res.status === 409) {
    // O objeto já não está em custódia, ou a pessoa está bloqueada (US-23): a api diz qual.
    const body = await res.json().catch(() => ({}));
    return {
      error:
        typeof body.message === "string" && body.message.startsWith("Esta pessoa")
          ? body.message
          : "O objeto já não está em custódia: entretanto foi registada outra decisão. Recarrega o caso.",
    };
  }
  if (res.status === 404) {
    return { error: "Este caso ou este objeto já não existe." };
  }
  if (res.status === 403) {
    return { error: "Só os vigilantes da portaria podem decidir a posse." };
  }
  if (res.status === 400) {
    const body = await res.json().catch(() => ({}));
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    return { error: message ?? "Verifica a decisão." };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/**
 * Regista a entrega de uma posse aprovada (US-24). Se a api a recusar, devolve a
 * mensagem para o vigilante.
 */
export async function registerHandover(
  confirmationId: string,
): Promise<DeskConfirmation | { error: string }> {
  const res = await apiFetch(
    `/desk-confirmations/${encodeURIComponent(confirmationId)}/handover`,
    { method: "POST" },
  );
  if (res.status === 409) {
    return {
      error:
        "A entrega já foi registada, ou a posse já não está aprovada. Recarrega o caso.",
    };
  }
  if (res.status === 404 || res.status === 400) {
    return { error: "Esta posse aprovada já não existe. Recarrega o caso." };
  }
  if (res.status === 403) {
    return { error: "Só os vigilantes da portaria podem registar entregas." };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function getFoundItem(id: string): Promise<FoundItem | null> {
  const res = await apiFetch(`/found-items/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 400 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Uma foto de um objeto, sem a imagem (US-08.2). */
export type FoundItemPhoto = {
  id: string;
  contentType: "image/jpeg" | "image/png";
  size: number;
  createdAt: string;
};

/** As fotos de um objeto. Vazio se o objeto não existir ou a pessoa não puder vê-lo. */
export async function listFoundItemPhotos(
  foundItemId: string,
): Promise<FoundItemPhoto[]> {
  const res = await apiFetch(
    `/found-items/${encodeURIComponent(foundItemId)}/photos`,
    { cache: "no-store" },
  );
  if (res.status === 404 || res.status === 400 || res.status === 403) {
    return [];
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** Junta uma foto ao objeto (US-08.2). Num erro, devolve a mensagem da api. */
export async function addFoundItemPhoto(
  foundItemId: string,
  photo: File,
): Promise<FoundItemPhoto | { error: string }> {
  const body = new FormData();
  body.set("photo", photo);
  const res = await apiFetch(
    `/found-items/${encodeURIComponent(foundItemId)}/photos`,
    { method: "POST", body },
  );
  if (res.status === 413) {
    return { error: "A foto passa dos 5 MB. Tira outra com menos qualidade." };
  }
  if ([400, 404, 409].includes(res.status)) {
    const error = await res.json().catch(() => ({}));
    return { error: error.message ?? "Não foi possível juntar a foto." };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

/** A imagem de uma foto, tal como a api a devolve (ver app/api/fotos). */
export async function fetchFoundItemPhoto(
  foundItemId: string,
  photoId: string,
): Promise<Response> {
  return apiFetch(
    `/found-items/${encodeURIComponent(foundItemId)}/photos/${encodeURIComponent(photoId)}`,
    { cache: "no-store" },
  );
}

/** Um espaço do catálogo do ISEP (US-30). */
export type Space = { code: string; building: string; name: string };

/**
 * Os espaços do catálogo, através da api, que guarda uma cache. Devolve null se o
 * catálogo não estiver disponível: o formulário passa a aceitar texto livre.
 * O endpoint é público, por isso não precisa de sessão.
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

/** Uma sugestão na fila do vigilante (US-12.2). Sem a identidade do dono nem os detalhes privados. */
export type MatchSuggestion = {
  id: string;
  score: { value: number; origin: string; version: string; explanation: string };
  /** Pontuada só pelas regras, porque a IA falhou ou está desligada (US-13). */
  withoutAi: boolean;
  createdAt: string;
  lostReport: {
    id: string;
    description: string;
    additionalDescription?: string;
    locations: string[];
    approximateLocation: boolean;
    lostBetween?: { from: string; to: string };
  };
  foundItem: {
    id: string;
    custodyCode: string;
    category: string;
    description: string;
    location: string | null;
    foundAt: string;
    dropOffPoint: { id: string; name: string; openingHours: string };
  };
};

/** A fila de sugestões, ou `null` se a pessoa não for vigilante (403). */
export async function listMatchSuggestions(): Promise<MatchSuggestion[] | null> {
  const res = await apiFetch("/match-suggestions", { cache: "no-store" });
  if (res.status === 403) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export type SuggestionDecision =
  | { id: string; status: "VALIDATED" | "REJECTED"; caseCode?: string }
  | { error: string };

/** Valida ou rejeita uma sugestão (US-14). Um 409 quer dizer que já foi decidida. */
export async function decideMatchSuggestion(
  id: string,
  decision: "validate" | "reject",
  reason?: string,
): Promise<SuggestionDecision> {
  const res = await apiFetch(
    `/match-suggestions/${encodeURIComponent(id)}/${decision}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reason ? { reason } : {}),
    },
  );
  if (res.status === 409 || res.status === 404) {
    const body = await res.json().catch(() => ({}));
    return { error: body.message ?? "Esta sugestão já foi decidida." };
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  // A rejeição responde 204, sem corpo.
  return decision === "reject" ? { id, status: "REJECTED" } : res.json();
}
