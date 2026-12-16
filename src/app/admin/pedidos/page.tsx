import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { avancarPedido, cancelarPedido, confirmarPagamento } from "../actions";
import { dataHora, moeda } from "@/lib/format";
import { STATUS_PEDIDO, type StatusPedido } from "@/lib/types";

export const metadata = { title: "Pedidos" };
const PROXIMO: Partial<Record<StatusPedido, StatusPedido>> = { pago: "separando", separando: "enviado", enviado: "entregue" };

export default async function Pedidos({ searchParams }: PageProps<"/admin/pedidos">) {
  const { status, erro } = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("pedidos")
    .select("id, codigo, status, total, criado_em, acesso_token, contato_nome, contato_whatsapp, contato_documento, clientes(nome, documento, tipo_pessoa), pagamentos(metodo, status)")
    .order("criado_em", { ascending: false }).limit(200);
  if (typeof status === "string" && status) q = q.eq("status", status);
  const { data } = await q;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pedidos</h1>
      {typeof erro === "string" && erro ? <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{erro}</p> : null}
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/admin/pedidos" className={!status ? "btn-primario" : "btn-claro"}>Todos</Link>
        {Object.entries(STATUS_PEDIDO).map(([k, v]) => (
          <Link key={k} href={`/admin/pedidos?status=${k}`} className={status === k ? "btn-primario" : "btn-claro"}>{v}</Link>
        ))}
      </div>
      <div className="card overflow-hidden">
        <table className="tabela">
          <thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Pagamento</th><th className="text-right">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {data?.map((p) => {
              const c = p.clientes as unknown as { nome: string; documento: string; tipo_pessoa: string };
              const pg = (p.pagamentos as { metodo: string; status: string }[]).at(-1);
              const st = p.status as StatusPedido;
              const prox = PROXIMO[st];
              return (
                <tr key={p.id}>
                  <td><Link href={`/pedido/${p.codigo}`} className="font-mono text-xs underline">{p.codigo}</Link></td>
                  <td>{dataHora(p.criado_em)}</td>
                  <td>
                    {c ? <>{c.nome}<div className="text-xs text-zinc-500">{c.tipo_pessoa} {c.documento}</div></> : (
                      <>
                        {p.contato_nome} <span className="rounded bg-zinc-100 px-1 text-[10px] uppercase text-zinc-500">sem cadastro</span>
                        <div className="text-xs">
                          <a href={`https://wa.me/${p.contato_whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-green-700 underline">WhatsApp {p.contato_whatsapp}</a>
                          {p.contato_documento ? <span className="text-zinc-500"> · {p.contato_documento}</span> : null}
                        </div>
                      </>
                    )}
                  </td>
                  <td>{pg ? `${pg.metodo} · ${pg.status}` : "-"}</td>
                  <td className="text-right">{moeda(p.total)}</td>
                  <td>{STATUS_PEDIDO[st]}</td>
                  <td className="space-x-2 whitespace-nowrap text-xs">
                    {prox ? <form action={avancarPedido.bind(null, p.id, prox)} className="inline"><button className="btn-claro px-2 py-1 text-xs">→ {STATUS_PEDIDO[prox]}</button></form> : null}
                    {st === "aguardando_pagamento" ? (
                      <>
                        <form action={confirmarPagamento.bind(null, p.id)} className="inline"><button className="btn-amarelo px-2 py-1 text-xs">Confirmar pagamento</button></form>
                        <form action={cancelarPedido.bind(null, p.id)} className="inline"><button className="text-red-600">Cancelar</button></form>
                      </>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
