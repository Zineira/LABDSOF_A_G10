import { cookies } from "next/headers";

// Cookie com o token de sessão emitido pela api (ADR-007). HttpOnly: o browser
// guarda-o mas o JavaScript da página não o lê; só o servidor Next.js o envia à api.
export const SESSION_COOKIE = "lf_session";

export type SessionUser = {
  id: string;
  role: "MEMBER" | "GUARD" | "ADMIN";
  name: string;
};

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/**
 * Quem está autenticado, lido do token sem validar a assinatura. Serve só para
 * mostrar o nome e escolher o menu: quem decide o acesso é sempre a api.
 */
export async function sessionUser(): Promise<SessionUser | null> {
  const token = await sessionToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[0], "base64url").toString("utf8"),
    );
    if (payload.exp * 1000 <= Date.now()) return null;
    return { id: payload.sub, role: payload.role, name: payload.name };
  } catch {
    return null;
  }
}

export async function saveSession(token: string, expiresAt: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
