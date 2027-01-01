import Link from "next/link";
import { getNotificationPreferences, listNotifications } from "@/lib/api";
import { formatDate } from "./format";
import { PreferencesForm } from "./preferences-form";

export const metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  const [notifications, preferences] = await Promise.all([
    listNotifications(),
    getNotificationPreferences(),
  ]);

  return (
    <main className="page page-width">
      <h1 className="page-title">Notificações</h1>
      {notifications.length === 0 ? (
        <p className="muted">
          Ainda não tens notificações. Avisamos-te aqui
          {preferences.email ? " e por email" : ""} quando houver uma possível
          correspondência para um objeto que perdeste.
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
      <PreferencesForm email={preferences.email} />
    </main>
  );
}
