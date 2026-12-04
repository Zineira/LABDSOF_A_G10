// Simulador do catálogo de espaços do ISEP (US-30). Faz de sistema externo: a api
// só o conhece pelo SPACES_URL, como faria com o sistema real.
//
// Os espaços em spaces.json são de exemplo, não o catálogo real do ISEP.
// Para a demo de falhas (EN-08):
//   SIM_FAILURE_RATE  fração de pedidos que falham com 503 (0 a 1, por defeito 0)
//   SIM_DELAY_MS      atraso de cada resposta em ms (por defeito 0)
// Sem dependências: corre com o node:24-alpine do Docker Hub.

import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const spaces = readFileSync(new URL("./spaces.json", import.meta.url), "utf8");
const port = Number(process.env.PORT ?? 4000);
const failureRate = Number(process.env.SIM_FAILURE_RATE ?? 0);
const delayMs = Number(process.env.SIM_DELAY_MS ?? 0);

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(body);
}

const server = createServer((req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, '{"status":"ok"}');
  }
  if (req.method !== "GET" || req.url !== "/spaces") {
    return send(res, 404, '{"error":"Not Found"}');
  }
  setTimeout(() => {
    if (Math.random() < failureRate) {
      console.log("GET /spaces -> 503 (falha simulada)");
      return send(res, 503, '{"error":"Service Unavailable"}');
    }
    console.log("GET /spaces -> 200");
    send(res, 200, spaces);
  }, delayMs);
});

server.listen(port, () => {
  console.log(
    `Simulador de espaços na porta ${port} (falhas: ${failureRate}, atraso: ${delayMs} ms)`,
  );
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
