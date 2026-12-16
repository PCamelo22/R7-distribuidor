// Cabeçalhos de segurança. A CSP é montada a cada request (nonce novo) no proxy.ts;
// os demais cabeçalhos valem para todas as rotas, inclusive arquivos estáticos (next.config.ts).

const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_WS = SUPABASE.replace(/^http/, "ws");
const TURNSTILE = "https://challenges.cloudflare.com";

export function montarCsp(nonce: string, dev = process.env.NODE_ENV === "development") {
  const diretivas: Record<string, string[]> = {
    "default-src": ["'self'"],
    // strict-dynamic: só roda script com o nonce deste request (ou carregado por um deles)
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])],
    // estilo inline (atributo style do React) é de baixo risco; script inline não
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "blob:", SUPABASE],
    "font-src": ["'self'"],
    "connect-src": ["'self'", SUPABASE, SUPABASE_WS, "https://viacep.com.br", "https://brasilapi.com.br",
      "https://api.cnpja.com", TURNSTILE],
    "frame-src": ["https://www.youtube-nocookie.com", "https://player.vimeo.com", TURNSTILE],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    ...(dev ? {} : { "upgrade-insecure-requests": [] }),
  };
  return Object.entries(diretivas).map(([k, v]) => [k, ...v.filter(Boolean)].join(" ")).join("; ");
}

export const CABECALHOS_SEGURANCA = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
