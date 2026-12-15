import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { getProvider } from "./index";
import type { MetodoPagamento } from "./types";

/**
 * Cria a tentativa de pagamento de um pedido.
 * O valor SEMPRE vem do pedido gravado no banco, nunca do navegador.
 */
export async function iniciarPagamento(pedidoId: number, metodo: MetodoPagamento, parcelas = 1, cartaoToken?: string) {
  const db = createServiceClient();
  const provider = getProvider();

  const { data: pedido, error } = await db
    .from("pedidos")
    .select("id, codigo, total, status, cliente:clientes(nome, email, documento)")
    .eq("id", pedidoId)
    .single();
  if (error || !pedido) throw new Error("Pedido não encontrado");
  if (pedido.status !== "aguardando_pagamento") throw new Error("Pedido não está aguardando pagamento");
  const cliente = pedido.cliente as unknown as { nome: string; email: string; documento: string };

  const { data: pg, error: e2 } = await db
    .from("pagamentos")
    .insert({ pedido_id: pedido.id, provedor: provider.nome, metodo, valor: pedido.total, parcelas })
    .select("id")
    .single();
  if (e2 || !pg) throw new Error("Falha ao registrar pagamento: " + e2?.message);

  const r = await provider.criarCobranca({
    pagamentoId: pg.id,
    pedidoCodigo: pedido.codigo,
    valor: Number(pedido.total),
    metodo,
    parcelas,
    cartaoToken,
    cliente,
    urlRetorno: `${process.env.NEXT_PUBLIC_SITE_URL}/pedido/${pedido.codigo}`,
  });

  await db.from("pagamentos").update({
    provedor_id: r.provedorId,
    pix_copia_cola: r.pixCopiaCola ?? null,
    boleto_url: r.boletoUrl ?? null,
    checkout_url: r.checkoutUrl ?? null,
    expira_em: r.expiraEm?.toISOString() ?? null,
  }).eq("id", pg.id);

  if (r.status !== "pendente") {
    const { error: e3 } = await db.rpc("registrar_status_pagamento", { p_pagamento_id: pg.id, p_status: r.status });
    if (e3) throw new Error(e3.message);
  }
  return { pagamentoId: pg.id, codigo: pedido.codigo as string, ...r };
}

/** Processa um webhook de forma idempotente. Retorna "duplicado" se o evento já foi visto. */
export async function processarWebhook(provedorNome: string, headers: Headers, corpo: string) {
  const provider = getProvider(provedorNome);
  const evento = await provider.interpretarWebhook(headers, corpo);
  const db = createServiceClient();

  const { data: reg, error } = await db
    .from("pagamento_eventos")
    .upsert(
      { provedor: provider.nome, evento_id: evento.eventoId, payload: JSON.parse(corpo) },
      { onConflict: "provedor,evento_id", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw new Error(error.message);
  let eventoRowId: number;
  if (reg?.length) {
    eventoRowId = reg[0].id;
  } else {
    // Já recebido. Se foi processado, ignora; se falhou antes, tenta de novo.
    const { data: ant } = await db.from("pagamento_eventos").select("id, processado_em")
      .eq("provedor", provider.nome).eq("evento_id", evento.eventoId).single();
    if (!ant || ant.processado_em) return "duplicado" as const;
    eventoRowId = ant.id;
  }

  try {
    const { data: pg } = await db
      .from("pagamentos")
      .select("id, pedido_id")
      .eq("provedor", provider.nome)
      .eq("provedor_id", evento.provedorId)
      .single();
    if (!pg) throw new Error("Pagamento não encontrado para " + evento.provedorId);

    const { error: e2 } = await db.rpc("registrar_status_pagamento", { p_pagamento_id: pg.id, p_status: evento.status });
    if (e2) throw new Error(e2.message);

    // Pix/boleto vencido e nenhuma outra tentativa viva: devolve o estoque.
    if (evento.status === "expirado") {
      const { count } = await db.from("pagamentos").select("id", { count: "exact", head: true })
        .eq("pedido_id", pg.pedido_id).in("status", ["pendente", "aprovado"]);
      if (!count) await db.rpc("cancelar_pedido", { p_pedido_id: pg.pedido_id, p_status: "expirado" });
    }
    await db.from("pagamento_eventos").update({ processado_em: new Date().toISOString() }).eq("id", eventoRowId);
    return "ok" as const;
  } catch (e) {
    await db.from("pagamento_eventos").update({ erro: String(e) }).eq("id", eventoRowId);
    throw e;
  }
}
