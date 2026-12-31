import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera um servidor autónomo para a imagem Docker (ver Dockerfile).
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  agentRules: false,
  // Não dizer nas respostas que software corre no servidor (#255).
  poweredByHeader: false,
  // Uma foto de telemóvel passa de 1 MB, o limite das server actions. A api aceita
  // até 5 MB por foto (US-08.2); a folga é para o resto do formulário.
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
