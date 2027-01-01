import { getMyData } from "@/lib/api";

// «Descarregar os meus dados» (US-04): o browser nunca fala diretamente com a API.
export async function GET() {
  return new Response(JSON.stringify(await getMyData(), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="os-meus-dados.json"',
      "Cache-Control": "no-store",
    },
  });
}
