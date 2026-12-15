import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductGrid } from "@/components/ProductCard";
import { midiaUrl } from "@/lib/format";
import type { ProdutoLoja } from "@/lib/types";

export default async function Home() {
  const supabase = await createClient();
  const agora = new Date().toISOString();
  const [{ data: banners }, { data: secoes }] = await Promise.all([
    supabase.from("banners").select("*").eq("ativo", true)
      .or(`inicio.is.null,inicio.lte.${agora}`).or(`fim.is.null,fim.gt.${agora}`).order("ordem"),
    supabase.from("home_secoes").select("id, titulo, regra").eq("ativo", true).order("ordem"),
  ]);

  const blocos = await Promise.all(
    (secoes ?? []).map(async (s) => {
      const { data } = await supabase.rpc("home_secao_produtos", { p_secao_id: s.id });
      return { ...s, produtos: (data ?? []) as ProdutoLoja[] };
    }),
  );

  return (
    <div className="space-y-10">
      {banners?.length ? (
        <section className="grid gap-4 md:grid-cols-2">
          {banners.map((b) => {
            const img = midiaUrl(b.imagem_desktop);
            const conteudo = img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img} alt={b.titulo ?? ""} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col justify-center gap-2 p-8">
                <h2 className="text-2xl font-black">{b.titulo}</h2>
                {b.subtitulo ? <p className="text-sm text-zinc-700">{b.subtitulo}</p> : null}
              </div>
            );
            return (
              <Link key={b.id} href={b.link ?? "#"}
                className="block h-48 overflow-hidden rounded-2xl border-l-8 border-r7-amarelo bg-r7-cinza md:first:col-span-2">
                {conteudo}
              </Link>
            );
          })}
        </section>
      ) : null}

      {blocos.filter((b) => b.produtos.length).map((b) => (
        <section key={b.id} id={b.regra === "promocao_ativa" ? "ofertas" : undefined}>
          <h2 className="mb-4 text-xl font-bold">
            <span className="mr-2 inline-block h-4 w-1.5 bg-r7-amarelo align-middle" />
            {b.titulo}
          </h2>
          <ProductGrid produtos={b.produtos} />
        </section>
      ))}
    </div>
  );
}
