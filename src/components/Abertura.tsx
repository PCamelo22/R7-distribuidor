/**
 * Tela de abertura: logo animado só na primeira abertura da loja em cada sessão do navegador.
 *
 * Tudo é HTML + CSS (sem esperar o React): a loja carrega por baixo ao mesmo tempo,
 * e a abertura some sozinha em ~2 s. O script roda antes da abertura ser desenhada:
 * se a sessão já viu a abertura, marca o <html> e o CSS a esconde, sem piscar.
 */
/** Frase da abertura. Troque aqui. */
export const FRASE_ABERTURA = "Eletrônicos no atacado e no varejo, com o melhor preço.";

const SCRIPT = `try{var k="r7-abertura";if(sessionStorage.getItem(k)){document.documentElement.setAttribute("data-r7-abriu","")}else{sessionStorage.setItem(k,"1")}}catch(e){}`;

export function Abertura() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <div id="r7-abertura" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/abertura-logo.png" alt="" width={176} height={176} fetchPriority="high" />
        <p className="r7-abertura-frase">{FRASE_ABERTURA}</p>
        <span className="r7-abertura-barra" />
      </div>
    </>
  );
}
