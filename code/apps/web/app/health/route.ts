// Health check do web, para o Docker saber que o servidor responde (EN-06, NFR-06).
// Não depende da api: se a api cair, o web continua de pé e mostra o erro.
export function GET() {
  return Response.json({ status: 'ok' });
}
