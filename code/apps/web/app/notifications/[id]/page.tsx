import Link from "next/link";
import { notFound } from "next/navigation";
import { openNotification } from "@/lib/api";
import { formatDate } from "../format";

export const metadata = { title: "Notificação" };

// Abrir a página marca a notificação como lida (US-18).
export default async function NotificationPage({
  params,
}: PageProps<"/notifications/[id]">) {
  const { id } = await params;
  const notification = await openNotification(id);
  if (!notification) {
    notFound();
  }

  return (
    <main className="page page-width">
      <p className="eyebrow">{formatDate(notification.createdAt)}</p>
      <h1 className="page-title">{notification.subject}</h1>
      <div className="notification-body">{notification.body}</div>
      <div className="actions">
        <Link href="/notifications">Voltar às notificações</Link>
      </div>
    </main>
  );
}
