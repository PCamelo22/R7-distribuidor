import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Loja e painel dependem da sessão do usuário em quase todas as telas: renderização dinâmica simples.
  cacheComponents: false,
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
