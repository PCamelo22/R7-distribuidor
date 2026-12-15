import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { dataHora, moeda } from "@/lib/format";
import { STATUS_PEDIDO, type StatusPedido } from "@/lib/types";
import { provedorAtual } from "@/lib/payments";
import { simularWebhook } from "./actions";

export default async function Pedido({ params }: PageProps<"/pedido/[codigo]">) {
  const { codigo } = await params;
  const { supabase, user } = await getUser();
  if (!user) notFound();
  const { data: p } = await supabase.from("pedidos")
    .select("*, pedido_itens(*), pagamentos(*)").eq("codigo", codigo).single();
  if (!p) notFound();
  const pg = [...(p.pagamentos ?? [])].sort((a, b) => b.id - a.id)[0];
  const mock = provedorAtual() === "mock";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Pedido {p.codigo}</h1>
        <p className="text-sm text-zinc-500">{dataHora(p.criado_em)} · <strong>{STATUS_PEDIDO[p.status as StatusPedido]}</strong></p>
      </div>

      {pg && p.status === "aguardando_pagamento" ? (
        <section className="card space-y-3 border-r7-amarelo p-5">
          <h2 className="font-bold">Pagamento via {pg.metodo === "pix" ? "Pix" : pg.metodo === "boleto" ? "boleto" : "cartão"}</h2>
          {pg.status === "recusado" ? <p className="text-sm text-red-600">Pagamento recusado. Tente outra forma de pagamento.</p> : null}
          {pg.pix_copia_cola ? (
            <div><label className="label">Pix copia e cola</label><textarea readOnly value={pg.pix_copia_cola} className="input h-24 font-mono text-xs" /></div>
          ) : null}
          {pg.boleto_url ? <a href={pg.boleto_url} className="btn-claro">Abrir boleto</a> : null}
          {pg.expira_em ? <p className="text-xs text-zinc-500">Válido até {dataHora(pg.expira_em)}</p> : null}
          {mock && pg.status === "pendente" ? (
            <div className="flex gap-2 rounded-lg bg-zinc-50 p-3">
              <span className="text-xs text-zinc-500">Modo teste:</span>
              <form action={simularWebhook.bind(null, pg.id, "aprovado")}><button className="btn-primario text-xs">Simular pagamento aprovado</button></form>
              <form action={simularWebhook.bind(null, pg.id, "expirado")}><button className="btn-claro text-xs">Simular expiração</button></form>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="card p-5">
        <div className="overflow-x-auto"><table className="tabela">
          <thead><tr><th>Produto</th><th>Qtd</th><th>Unitário</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {p.pedido_itens.map((i: { produto_id: number; nome: string; sku: string; quantidade: number; preco_unitario: number; faixa_qtd_min: number }) => (
              <tr key={i.produto_id}>
                <td>{i.nome}<div className="text-xs text-zinc-500">{i.sku} · {i.faixa_qtd_min === 1 ? "varejo" : `atacado ${i.faixa_qtd_min}+`}</div></td>
                <td>{i.quantidade}</td><td>{moeda(i.preco_unitario)}</td>
                <td className="text-right">{moeda(i.preco_unitario * i.quantidade)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="mt-3 space-y-1 text-right text-sm">
          <div>Subtotal: {moeda(p.subtotal)}</div>
          {Number(p.desconto) > 0 ? <div className="text-green-700">Desconto de promoção: −{moeda(p.desconto)}</div> : null}
          <div className="text-lg font-bold">Total: {moeda(p.total)}</div>
        </div>
      </section>
    </div>
  );
}
