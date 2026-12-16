import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProdutoForm, type ProdutoEdit } from "@/components/admin/ProdutoForm";
import { MidiaManager } from "@/components/admin/MidiaManager";
import { excluirProduto } from "../../actions";
import type { Midia } from "@/lib/types";

export default async function EditarProduto({ params, searchParams }: PageProps<"/admin/produtos/[id]">) {
  const { id } = await params;
  const { novo } = await searchParams;
  const supabase = await createClient();
  const [{ data: p }, { data: categorias }, { data: midias }] = await Promise.all([
    supabase.from("produtos").select("*, marcas(nome), produto_precos(qtd_min, preco)").eq("id", id).single(),
    supabase.from("categorias").select("id, nome, departamentos(nome)").order("departamento_id").order("ordem"),
    supabase.from("produto_midias").select("*").eq("produto_id", id).order("ordem").order("id"),
  ]);
  if (!p) notFound();
  const produto: ProdutoEdit = {
    ...p,
    marca: (p.marcas as { nome: string } | null)?.nome ?? null,
    faixas: [...p.produto_precos].sort((a, b) => a.qtd_min - b.qtd_min).map((f) => ({ qtd_min: f.qtd_min, preco: Number(f.preco) })),
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{p.nome}</h1>
        <div className="flex gap-2">
          {p.status === "ativo" ? <Link href={`/produto/${p.slug}`} target="_blank" className="btn-claro">Ver na loja</Link> : null}
          <form action={excluirProduto.bind(null, p.id)}><button className="btn-perigo">Excluir</button></form>
        </div>
      </div>
      {novo ? <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Produto criado. Agora envie as imagens e vídeos.</p> : null}
      <MidiaManager produtoId={p.id} midias={(midias ?? []) as Midia[]} />
      <ProdutoForm categorias={(categorias ?? []) as never} produto={produto} />
    </div>
  );
}
