import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera um servidor autónomo para a imagem Docker (ver Dockerfile).
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  agentRules: false,
  // Não dizer nas respostas que software corre no servidor (#255).
  poweredByHeader: false,
};

export default nextConfig;
