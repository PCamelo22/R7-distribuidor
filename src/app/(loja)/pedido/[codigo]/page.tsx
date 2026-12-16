import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { dataHora, moeda } from "@/lib/format";
import { STATUS_PEDIDO, type StatusPedido } from "@/lib/types";
import { provedorAtual } from "@/lib/payments";
import { simularWebhook } from "./actions";
import { linkWhatsApp, RESERVA_HORAS } from "@/lib/payments/whatsapp";
import { EnviarWhatsApp } from "@/components/EnviarWhatsApp";

type End = { logradouro: string; numero: string; complemento?: string | null; bairro: string; cidade: string; uf: string; cep: string } | null;
const enderecoTexto = (e: End) => e ? `${e.logradouro}, ${e.numero}${e.complemento ? ` ${e.complemento}` : ""} - ${e.bairro}, ${e.cidade}/${e.uf} - CEP ${e.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : undefined;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Pedido({ params, searchParams }: PageProps<"/pedido/[codigo]">) {
  const { codigo } = await params;
  const { t } = await searchParams;
  const SELECT = "*, pedido_itens(*), pagamentos(*)";
  let p;
  if (typeof t === "string" && UUID.test(t)) {
    // Pedido sem cadastro: só abre com o token secreto do link (o código sozinho é fácil de adivinhar).
    const { data } = await createServiceClient().from("pedidos").select(SELECT)
      .eq("codigo", codigo).eq("acesso_token", t).is("cliente_id", null).maybeSingle();
    p = data;
  } else {
    const { supabase, user } = await getUser();
    if (!user) notFound();
    const { data } = await supabase.from("pedidos").select(SELECT).eq("codigo", codigo).maybeSingle();
    p = data;
  }
  if (!p) notFound();
  const visitante = !p.cliente_id;
  const pg = [...(p.pagamentos ?? [])].sort((a, b) => b.id - a.id)[0];
  const mock = provedorAtual() === "mock";
  const reservadoAte = dataHora(new Date(new Date(p.criado_em).getTime() + RESERVA_HORAS * 3600_000).toISOString());
  type Item = { produto_id: number; nome: string; sku: string; quantidade: number; preco_unitario: number; faixa_qtd_min: number };
  // Link gerado na hora de abrir a página, para a saudação (bom dia/boa tarde/boa noite) bater com o horário do envio.
  const wa = pg?.provedor === "whatsapp" ? linkWhatsApp({
    codigo: p.codigo, total: Number(p.total), subtotal: Number(p.subtotal), desconto: Number(p.desconto),
    entrega: enderecoTexto(p.endereco),
    itens: (p.pedido_itens as Item[]).map((i) => ({ sku: i.sku, nome: i.nome, quantidade: i.quantidade, precoUnitario: Number(i.preco_unitario), faixaQtdMin: i.faixa_qtd_min })),
  }) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Pedido {p.codigo}</h1>
        <p className="text-sm text-zinc-500">{dataHora(p.criado_em)} · <strong>{STATUS_PEDIDO[p.status as StatusPedido]}</strong></p>
        {visitante && t ? <p className="mt-1 text-xs text-zinc-500">Pedido de {p.contato_nome}. Guarde este link: é o único jeito de abrir este pedido sem cadastro.</p> : null}
      </div>

      {wa && p.status === "aguardando_pagamento" ? (
        <section className="card space-y-3 border-green-500 p-5">
          <h2 className="font-bold">Falta só enviar o pedido para a R7</h2>
          <p className="text-sm text-zinc-600">
            {p.estoque_baixado
              ? <>Seu pedido e o estoque estão reservados até <strong>{reservadoAte}</strong>.</>
              : <>Seu pedido fica aberto até <strong>{reservadoAte}</strong>. A R7 confirma a disponibilidade na conversa.</>}{" "}
            Toque no botão para mandar o resumo pelo WhatsApp; a forma de pagamento é combinada direto na conversa.
          </p>
          <EnviarWhatsApp href={wa} codigo={p.codigo} reservadoAte={reservadoAte} horas={RESERVA_HORAS} reservaEstoque={p.estoque_baixado} />
        </section>
      ) : null}

      {pg && !wa && p.status === "aguardando_pagamento" ? (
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
        <ul className="divide-y divide-zinc-100 text-sm">
          {p.pedido_itens.map((i: { produto_id: number; nome: string; sku: string; quantidade: number; preco_unitario: number; faixa_qtd_min: number }) => (
            <li key={i.produto_id} className="flex justify-between gap-3 py-3 first:pt-0">
              <div className="min-w-0">
                <div className="font-medium">{i.nome}</div>
                <div className="text-xs text-zinc-500">
                  {i.quantidade} × {moeda(i.preco_unitario)} · {i.sku} · {i.faixa_qtd_min === 1 ? "varejo" : `atacado ${i.faixa_qtd_min}+`}
                </div>
              </div>
              <div className="shrink-0 font-semibold">{moeda(i.preco_unitario * i.quantidade)}</div>
            </li>
          ))}
        </ul>
        <p className="mt-3 border-t pt-3 text-sm text-zinc-600">
          {p.endereco ? <>Entrega: {enderecoTexto(p.endereco)}</> : "Retirada ou entrega combinada pelo WhatsApp."}
        </p>
        <div className="mt-3 space-y-1 text-right text-sm">
          <div>Subtotal: {moeda(p.subtotal)}</div>
          {Number(p.desconto) > 0 ? <div className="text-green-700">Desconto de promoção: −{moeda(p.desconto)}</div> : null}
          <div className="text-lg font-bold">Total: {moeda(p.total)}</div>
        </div>
      </section>
    </div>
  );
}
