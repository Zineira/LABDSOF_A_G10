import Link from "next/link";
import { listNotifications } from "@/lib/api";
import { formatDate } from "./format";

export default async function NotificationsPage() {
  const notifications = await listNotifications();

  return (
    <main className="page page-width">
      <h1 className="page-title">Notificações</h1>
      {notifications.length === 0 ? (
        <p className="muted">
          Ainda não tens notificações. Avisamos-te aqui e por email quando houver
          uma possível correspondência para um objeto que perdeste.
        </p>
      ) : (
        <ul className="notification-list">
          {notifications.map((n) => (
            <li key={n.id} className={n.readAt ? undefined : "unread"}>
              <Link href={`/notifications/${n.id}`}>
                <span className="notification-subject">{n.subject}</span>
                <span className="notification-meta">
                  {formatDate(n.createdAt)}
                  {n.readAt ? "" : " · por ler"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
