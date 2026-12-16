import { headers } from "next/headers";
/**
 * Tela de abertura: logo animado em todo carregamento completo da página inicial (F5 ou reabrir).
 * Não aparece nas outras páginas, na navegação interna (o layout não recarrega) nem no /admin.
 *
 * Tudo é HTML + CSS (sem esperar o React): a loja carrega por baixo ao mesmo tempo,
 * e a abertura some sozinha em ~1,5 s. O script roda antes da abertura ser desenhada:
 * fora da página inicial, marca o <html> e o CSS a esconde, sem piscar.
 */
/** Frase da abertura. Troque aqui. */
export const FRASE_ABERTURA = "Eletrônicos no atacado e no varejo, com o melhor preço.";

const SCRIPT = `if(location.pathname!=="/")document.documentElement.setAttribute("data-r7-abriu","")`;

export async function Abertura() {
  // CSP: script inline só roda com o nonce do request (gerado no proxy.ts)
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <script nonce={nonce} dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div id="r7-abertura" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/abertura-logo.png" alt="" width={176} height={176} fetchPriority="high" />
        <p className="r7-abertura-frase">{FRASE_ABERTURA}</p>
        <span className="r7-abertura-barra" />
      </div>
    </>
  );
}
