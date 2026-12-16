import type { NextConfig } from "next";
import { CABECALHOS_SEGURANCA } from "./src/lib/seguranca";

const nextConfig: NextConfig = {
  /* config options here */
  // Loja e painel dependem da sessão do usuário em quase todas as telas: renderização dinâmica simples.
  cacheComponents: false,
  poweredByHeader: false,
  // Cabeçalhos de segurança em todas as rotas (a CSP com nonce é posta no proxy.ts)
  async headers() {
    return [{ source: "/:path*", headers: CABECALHOS_SEGURANCA }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
