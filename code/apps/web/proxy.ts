import { type NextRequest, NextResponse } from "next/server";

// Páginas que se abrem sem sessão: o login e os locais de entrega (US-32).
const PUBLIC_PATHS = ["/login", "/health", "/entregar"];

/**
 * Sem o cookie da sessão, manda para o login. É só uma verificação rápida:
 * quem valida o token e as permissões é a api (ADR-007).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  if (!isPublic && !request.cookies.has("lf_session")) {
    return NextResponse.redirect(new URL("/login", request.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  // Fora: ficheiros do Next.js, imagens e o ícone.
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico).*)"],
};
