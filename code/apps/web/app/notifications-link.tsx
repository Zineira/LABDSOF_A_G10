"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Link para as notificações com o número das que estão por ler (US-18).
 * Volta a pedir o número a cada mudança de página, para baixar depois de abrir uma.
 */
export function NotificationsLink() {
  const pathname = usePathname();
  const [unread, setUnread] = useState<number | null>(null);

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

  return (
    <Link href="/notifications" className="notifications-link">
      Notificações
      {unread ? (
        <span className="unread-count">
          {unread}
          <span className="visually-hidden"> por ler</span>
        </span>
      ) : null}
    </Link>
  );
}
