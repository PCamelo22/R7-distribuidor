import "server-only";

/**
 * Confere o token do Cloudflare Turnstile (captcha invisível) no servidor.
 * Sem TURNSTILE_SECRET_KEY configurada, deixa passar e avisa no log, para o checkout
 * não quebrar antes de a chave ser criada. Com a chave, token ausente ou inválido = bloqueio.
 */
export async function captchaValido(token: string | undefined | null, ip: string | null): Promise<boolean> {
  const segredo = process.env.TURNSTILE_SECRET_KEY;
  if (!segredo) {
    console.warn("[turnstile] TURNSTILE_SECRET_KEY ausente: captcha desligado");
    return true;
  }
  if (!token || token.length > 2048) return false;
  const corpo = new URLSearchParams({ secret: segredo, response: token });
  if (ip) corpo.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: corpo,
      signal: AbortSignal.timeout(8000),
    });
    const j = (await r.json()) as { success?: boolean; action?: string };
    return j.success === true && (!j.action || j.action === "checkout");
  } catch {
    return false;   // Cloudflare fora do ar: falha fechada
  }
}

export const captchaAtivo = () => !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
