import Link from "next/link";
import { Logo } from "./Logo";
import { CartBadge } from "./CartBadge";
import { createClient } from "@/lib/supabase/server";

export async function Header() {
  const supabase = await createClient();
  const [{ data: deps }, { data: auth }] = await Promise.all([
    supabase.from("departamentos").select("slug, nome").eq("ativo", true).order("ordem"),
    supabase.auth.getUser(),
  ]);
  const { data: admin } = auth.user ? await supabase.rpc("is_admin") : { data: false };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="bg-r7-preto px-2 py-1 text-center text-[11px] text-white sm:text-xs">
        Varejo a partir de 1 unidade. Atacado com preço por faixa de quantidade.
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <Logo />
        <form action="/busca" className="order-last w-full md:order-none md:w-auto md:flex-1">
          <input name="q" placeholder="Buscar produtos, SKU..." className="input" />
        </form>
        <nav className="ml-auto flex items-center gap-4 whitespace-nowrap text-sm font-medium md:ml-0">
          {admin ? <Link href="/admin" className="rounded bg-r7-amarelo px-2 py-1 text-xs font-bold">Painel</Link> : null}
          <Link href={auth.user ? "/conta" : "/entrar"}>{auth.user ? "Minha conta" : "Entrar"}</Link>
          <CartBadge />
        </nav>
      </div>
      <nav className="mx-auto flex max-w-7xl gap-5 overflow-x-auto px-4 pb-2 text-sm text-zinc-600">
        {deps?.map((d) => (
          <Link key={d.slug} href={`/departamento/${d.slug}`} className="whitespace-nowrap hover:text-r7-preto">
            {d.nome}
          </Link>
        ))}
      </nav>
    </header>
  );
}
