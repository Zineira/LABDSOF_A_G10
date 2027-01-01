import type { Metadata } from "next";
import { JetBrains_Mono, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { type SessionUser, sessionUser } from "@/lib/session";
import { BrandMark } from "./brand-mark";
import { SiteMenu } from "./site-menu";
import "./globals.css";

const serif = Source_Serif_4({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-serif",
});
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  // Cada página dá o seu título; sem ele, fica só o nome do site.
  title: { default: "Lost&Found ISEP", template: "%s · Lost&Found ISEP" },
  description: "Achados e perdidos do campus do ISEP",
};

const GUARD_LINKS = [
  { href: "/portaria/objetos", label: "Inventário" },
  { href: "/portaria/objetos/novo", label: "Registar objeto" },
  { href: "/portaria/sugestoes", label: "Sugestões" },
];

const LINKS: Record<SessionUser["role"], { href: string; label: string }[]> = {
  MEMBER: [
    { href: "/minhas-perdas", label: "As minhas perdas" },
    { href: "/os-meus-dados", label: "Os meus dados" },
  ],
  GUARD: [...GUARD_LINKS, { href: "/portaria/balcao", label: "Balcão" }],
  ADMIN: GUARD_LINKS,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await sessionUser();

  return (
    <html
      lang="pt-PT"
      className={`${serif.variable} ${sans.variable} ${mono.variable}`}
    >
      <body>
        <a href="#conteudo" className="skip-link">
          Saltar para o conteúdo
        </a>
        <header className="site-header">
          <div
            className={`page-width site-header-inner${user && user.role !== "MEMBER" ? " wide" : ""}`}
          >
            <Link href="/" className="brand">
              <BrandMark className="brand-mark" />
              Lost&amp;Found ISEP
            </Link>
            {user && (
              <SiteMenu
                userName={user.name}
                navLabel={user.role === "MEMBER" ? "Perdas e dados" : "Portaria"}
                links={LINKS[user.role]}
              />
            )}
          </div>
        </header>
        <div id="conteudo" tabIndex={-1}>
          {children}
        </div>
      </body>
    </html>
  );
}
