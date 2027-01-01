"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "./login/actions";

type NavLink = { href: string; label: string };

/**
 * Os links, as notificações e a sessão no cabeçalho. No computador aparecem em linha; no
 * telemóvel ficam atrás do botão «Menu», para o cabeçalho caber numa linha (US-38).
 */
export function SiteMenu({
  userName,
  navLabel,
  links,
}: {
  userName: string;
  navLabel: string;
  links: NavLink[];
}) {
  const pathname = usePathname();
  const [unread, setUnread] = useState<number | null>(null);
  // Guarda a página onde o menu foi aberto: ao mudar de página, fecha-se sozinho.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const toggle = useRef<HTMLButtonElement>(null);

  // O número das notificações por ler (US-18). Volta a pedi-lo a cada mudança de
  // página, para baixar depois de abrir uma.
  useEffect(() => {
    let active = true;
    fetch("/api/notifications/unread-count", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { unread: null }))
      .then((data: { unread: number | null }) => {
        if (active) setUnread(data.unread);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const current = (href: string) => (pathname === href ? "page" : undefined);
  const unreadCount = unread ? (
    <span className="unread-count">
      {unread}
      <span className="visually-hidden"> por ler</span>
    </span>
  ) : null;

  return (
    <div
      className="site-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpenAt(null);
          toggle.current?.focus();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        className="menu-toggle"
        aria-expanded={open}
        aria-controls="site-menu-items"
        onClick={() => setOpenAt(open ? null : pathname)}
      >
        Menu
        {unreadCount}
      </button>
      <div
        id="site-menu-items"
        className={open ? "site-menu-items open" : "site-menu-items"}
      >
        {links.length > 0 && (
          <nav className="site-nav" aria-label={navLabel}>
            {links.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={current(href)}>
                {label}
              </Link>
            ))}
          </nav>
        )}
        <Link
          href="/notifications"
          className="notifications-link"
          aria-current={current("/notifications")}
        >
          Notificações
          {unreadCount}
        </Link>
        <form action={logout} className="session">
          <span className="muted">{userName}</span>
          <button type="submit" className="link-button">
            Sair
          </button>
        </form>
      </div>
    </div>
  );
}
