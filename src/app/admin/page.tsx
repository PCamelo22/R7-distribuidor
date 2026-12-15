import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { moeda } from "@/lib/format";

export default async function AdminHome() {
  const supabase = await createClient();
  const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const [ativos, aguardando, pagosMes, baixo] = await Promise.all([
    supabase.from("produtos").select("id", { count: "exact", head: true }).eq("status", "ativo"),
    supabase.from("pedidos").select("id", { count: "exact", head: true }).eq("status", "aguardando_pagamento"),
    supabase.from("pedidos").select("total").in("status", ["pago", "separando", "enviado", "entregue"]).gte("criado_em", inicioMes),
    supabase.from("produtos").select("id, sku, nome, estoque, qtd_caixa").eq("status", "ativo").lt("estoque", 20).order("estoque").limit(10),
  ]);
  const faturamento = (pagosMes.data ?? []).reduce((s, p) => s + Number(p.total), 0);
  const kpis = [
    { t: "Produtos ativos", v: ativos.count ?? 0 },
    { t: "Pedidos aguardando pagamento", v: aguardando.count ?? 0 },
    { t: "Pedidos pagos no mês", v: pagosMes.data?.length ?? 0 },
    { t: "Faturamento pago no mês", v: moeda(faturamento) },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Resumo</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => <div key={k.t} className="card p-4"><div className="text-xs text-zinc-500">{k.t}</div><div className="text-2xl font-bold">{k.v}</div></div>)}
      </div>
      <section className="card p-5">
        <h2 className="mb-3 font-bold">Estoque baixo (menos de 20 un.)</h2>
        {baixo.data?.length ? (
          <div className="overflow-x-auto"><table className="tabela"><thead><tr><th>SKU</th><th>Produto</th><th>Estoque</th></tr></thead>
            <tbody>{baixo.data.map((p) => <tr key={p.id}><td>{p.sku}</td><td><Link className="underline" href={`/admin/produtos/${p.id}`}>{p.nome}</Link></td><td>{p.estoque}</td></tr>)}</tbody>
          </table></div>
        ) : <p className="text-sm text-zinc-500">Nenhum produto com estoque baixo.</p>}
      </section>
    </div>
  );
}
