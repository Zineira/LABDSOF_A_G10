import { fetchFoundItemPhoto } from "@/lib/api";

// A imagem de uma foto (US-08.2), pedida pela página do objeto e do balcão. O browser
// nunca fala diretamente com a API: a web pede-a com a sessão e devolve só a imagem.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/fotos/[foundItemId]/[photoId]">,
) {
  const { foundItemId, photoId } = await params;
  const res = await fetchFoundItemPhoto(foundItemId, photoId);
  if (!res.ok) {
    return new Response(null, { status: res.status });
  }
  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
