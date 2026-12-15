import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProductGrid } from "@/components/ProductCard";
import type { ProdutoLoja } from "@/lib/types";

export default async function Departamento({ params, searchParams }: PageProps<"/departamento/[slug]">) {
  const { slug } = await params;
  const { cat } = await searchParams;
  const supabase = await createClient();
  const { data: dep } = await supabase.from("departamentos")
    .select("nome, descricao, categorias(slug, nome, ordem)").eq("slug", slug).single();
  if (!dep) notFound();

  let q = supabase.from("v_produtos_loja").select("*").eq("departamento_slug", slug).order("nome");
  if (typeof cat === "string") q = q.eq("categoria_slug", cat);
  const { data } = await q;
  const cats = [...(dep.categorias ?? [])].sort((a, b) => a.ordem - b.ordem);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{dep.nome}</h1>
        {dep.descricao ? <p className="text-sm text-zinc-500">{dep.descricao}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/departamento/${slug}`} className={!cat ? "btn-primario" : "btn-claro"}>Todos</Link>
        {cats.map((c) => (
          <Link key={c.slug} href={`/departamento/${slug}?cat=${c.slug}`} className={cat === c.slug ? "btn-primario" : "btn-claro"}>
            {c.nome}
          </Link>
        ))}
      </div>
      <ProductGrid produtos={(data ?? []) as ProdutoLoja[]} />
    </div>
  );
}
