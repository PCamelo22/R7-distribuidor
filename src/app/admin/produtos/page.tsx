import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { moeda } from "@/lib/format";

export const metadata = { title: "Produtos" };

export default async function Produtos({ searchParams }: PageProps<"/admin/produtos">) {
  const { q, status } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("produtos")
    .select("id, sku, nome, status, estoque, qtd_caixa, categorias(nome), produto_precos(qtd_min, preco), produto_midias(count)")
    .order("nome").limit(200);
  if (typeof q === "string" && q) { const t = q.replace(/[%,()]/g, " "); query = query.or(`nome.ilike.%${t}%,sku.ilike.%${t}%`); }
  if (typeof status === "string" && status) query = query.eq("status", status);
  const { data } = await query;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Produtos</h1>
        <Link href="/admin/produtos/novo" className="btn-amarelo">+ Novo produto</Link>
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={typeof q === "string" ? q : ""} placeholder="Buscar por nome ou SKU" className="input max-w-sm" />
        <select name="status" defaultValue={typeof status === "string" ? status : ""} className="input w-40">
          <option value="">Todos</option><option value="ativo">Ativos</option><option value="rascunho">Rascunhos</option><option value="inativo">Inativos</option>
        </select>
        <button className="btn-claro">Filtrar</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="tabela">
          <thead><tr><th>SKU</th><th>Produto</th><th>Categoria</th><th>Varejo</th><th>Faixas</th><th>Mídias</th><th>Estoque</th><th>Status</th></tr></thead>
          <tbody>
            {data?.map((p) => {
              const precos = [...(p.produto_precos ?? [])].sort((a, b) => a.qtd_min - b.qtd_min);
              return (
                <tr key={p.id}>
                  <td className="font-mono text-xs">{p.sku}</td>
                  <td><Link href={`/admin/produtos/${p.id}`} className="font-medium underline">{p.nome}</Link></td>
                  <td>{(p.categorias as unknown as { nome: string } | null)?.nome}</td>
                  <td>{moeda(precos.find((x) => x.qtd_min === 1)?.preco)}</td>
                  <td>{precos.length}</td>
                  <td>{(p.produto_midias as unknown as { count: number }[])[0]?.count ?? 0}</td>
                  <td>{p.estoque}</td>
                  <td><span className={`rounded px-2 py-0.5 text-xs ${p.status === "ativo" ? "bg-green-100 text-green-800" : "bg-zinc-100"}`}>{p.status}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
