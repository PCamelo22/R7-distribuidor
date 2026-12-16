"use client";
import Script from "next/script";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

export type CaptchaRef = { reset: () => void };

/** Cloudflare Turnstile. Some sozinho quando NEXT_PUBLIC_TURNSTILE_SITE_KEY não está configurada. */
export const Captcha = forwardRef<CaptchaRef, { onToken: (t: string | null) => void }>(function Captcha({ onToken }, ref) {
  const chave = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const caixa = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const [carregou, setCarregou] = useState(typeof window !== "undefined" && !!window.turnstile);

  const desenhar = useCallback(() => {
    if (!chave || !caixa.current || !window.turnstile || id.current) return;
    id.current = window.turnstile.render(caixa.current, {
      sitekey: chave,
      action: "checkout",
      language: "pt-br",
      callback: (t: string) => onToken(t),
      "expired-callback": () => onToken(null),
      "error-callback": () => onToken(null),
    });
  }, [chave, onToken]);

  useEffect(() => {
    if (carregou) desenhar();
    return () => {
      if (id.current) window.turnstile?.remove(id.current);
      id.current = null;
    };
  }, [carregou, desenhar]);

  useImperativeHandle(ref, () => ({
    reset: () => { onToken(null); if (id.current) window.turnstile?.reset(id.current); },
  }), [onToken]);

  if (!chave) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive"
        onReady={() => setCarregou(true)} />
      <div ref={caixa} className="min-h-[65px]" />
    </>
  );
});
