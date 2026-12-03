import { countUnreadNotifications } from "@/lib/api";

// O contador do cabeçalho pede o número aqui: o browser nunca fala diretamente com a API.
export async function GET() {
  return Response.json({ unread: await countUnreadNotifications() });
}
