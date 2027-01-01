import Link from "next/link";
import { getTestUsers } from "@/lib/api";
import type { SessionUser } from "@/lib/session";
import { login } from "./actions";

export const metadata = { title: "Entrar" };

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<SessionUser["role"], string> = {
  MEMBER: "Membro da comunidade",
  GUARD: "Vigilante da portaria",
  ADMIN: "Administrador",
};

// Login simulado (ADR-007): escolhe-se um utilizador de teste. Com o SSO do ISEP,
// esta página passa a redirecionar para o login do ISEP.
export default async function LoginPage() {
  const users = await getTestUsers();

  return (
    <main className="page page-width">
      <h1 className="page-title">Entrar</h1>
      {users === null ? (
        <p>O login simulado está desligado neste ambiente.</p>
      ) : (
        <section className="panel" aria-labelledby="login-title">
          <h2 id="login-title" className="panel-bar">
            Conta do ISEP (simulada)
          </h2>
          <div className="panel-body login-list">
            <p className="muted">
              Ambiente de teste: escolhe com que utilizador queres entrar.
            </p>
            {users.map((user) => (
              <form key={user.id} action={login} className="login-option">
                <input type="hidden" name="userId" value={user.id} />
                <span>
                  {user.name}
                  <span className="muted"> · {ROLE_LABELS[user.role]}</span>
                </span>
                <button type="submit" className="button">
                  Entrar
                </button>
              </form>
            ))}
          </div>
        </section>
      )}
      <div className="actions">
        <Link href="/entregar">
          Encontraste um objeto? Vê onde o entregar, sem entrar
        </Link>
      </div>
    </main>
  );
}
