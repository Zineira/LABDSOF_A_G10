import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera um servidor autónomo para a imagem Docker (ver Dockerfile).
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  agentRules: false,
};

export default nextConfig;
