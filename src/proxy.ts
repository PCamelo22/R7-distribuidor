import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { montarCsp } from "@/lib/seguranca";

// Renova a sessão do Supabase a cada request e barra quem não está logado no /admin e /conta.
// A checagem de papel (admin) é feita de novo no layout e em cada Server Action.
// Também gera o nonce da CSP: só script com o nonce deste request roda na página.
export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = montarCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const seguir = () => NextResponse.next({ request: { headers: requestHeaders } });

  let response = seguir();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          requestHeaders.set("cookie", request.cookies.toString());
          response = seguir();
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  // No modo WhatsApp o checkout aceita visitante (sem cadastro); a página decide.
  const rotas = process.env.PAYMENT_PROVIDER === "whatsapp" ? ["/admin", "/conta"] : ["/admin", "/conta", "/checkout"];
  const protegido = rotas.some((p) => path.startsWith(p));
  if (protegido && !data.user) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.searchParams.set("volta", path);
    return NextResponse.redirect(url);
  }
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/pagamentos/webhook|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
