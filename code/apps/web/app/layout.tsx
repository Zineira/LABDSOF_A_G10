import type { Metadata } from "next";
import { JetBrains_Mono, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { sessionUser } from "@/lib/session";
import { BrandMark } from "./brand-mark";
import { logout } from "./login/actions";
import { NotificationsLink } from "./notifications-link";
import "./globals.css";

const serif = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-serif",
});
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Lost&Found ISEP",
  description: "Achados e perdidos do campus do ISEP",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await sessionUser();

  return (
    <html
      lang="pt-PT"
      className={`${serif.variable} ${sans.variable} ${mono.variable}`}
    >
      <body>
        <header className="site-header">
          <div className="page-width site-header-inner">
            <Link href="/" className="brand">
              <BrandMark className="brand-mark" />
              Lost&amp;Found ISEP
            </Link>
            {(user?.role === "GUARD" || user?.role === "ADMIN") && (
              <nav className="site-nav" aria-label="Portaria">
                <Link href="/portaria/objetos">Inventário</Link>
                <Link href="/portaria/objetos/novo">Registar objeto</Link>
                <Link href="/portaria/sugestoes">Sugestões</Link>
                {user?.role === "GUARD" && (
                  <Link href="/portaria/balcao">Balcão</Link>
                )}
              </nav>
            )}
            {user?.role === "MEMBER" && (
              <nav className="site-nav" aria-label="Perdas">
                <Link href="/minhas-perdas">As minhas perdas</Link>
              </nav>
            )}
            {user && <NotificationsLink />}
            {user && (
              <form action={logout} className="session">
                <span className="muted">{user.name}</span>
                <button type="submit" className="link-button">
                  Sair
                </button>
              </form>
            )}
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
