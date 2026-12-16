import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductGrid } from "@/components/ProductCard";
import type { ProdutoLoja } from "@/lib/types";

export default async function Busca({ searchParams }: PageProps<"/busca">) {
  const { q } = await searchParams;
  const termo = typeof q === "string" ? q.trim() : "";
  const supabase = await createClient();
  let query = supabase.from("v_produtos_loja").select("*").order("nome").limit(100);
  if (termo) {
    const t = termo.replace(/[%,()]/g, " ");
    query = query.or(`nome.ilike.%${t}%,sku.ilike.%${t}%`);
  }
  const { data } = await query;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{termo ? `Resultados para "${termo}"` : "Todos os produtos"}</h1>
      <ProductGrid produtos={(data ?? []) as ProdutoLoja[]} />
      {termo && !data?.length ? (
        <p className="text-sm">Tente outra palavra ou <Link href="/busca" className="underline">veja todos os produtos</Link>.</p>
      ) : null}
    </div>
  );
}
