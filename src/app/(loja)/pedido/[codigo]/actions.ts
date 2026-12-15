"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/supabase/server";
import { assinar } from "@/lib/payments/mock";
import { processarWebhook } from "@/lib/payments/service";
import { provedorAtual } from "@/lib/payments";

/** Só existe no modo mock: simula o gateway avisando que o Pix/boleto foi pago (ou expirou). */
export async function simularWebhook(pagamentoId: number, status: "aprovado" | "expirado") {
  if (provedorAtual() !== "mock") throw new Error("Disponível apenas no modo mock");
  const { supabase, user } = await getUser();
  if (!user) throw new Error("Não autenticado");
  // RLS garante que o usuário só enxerga pagamentos dos próprios pedidos
  const { data: pg } = await supabase.from("pagamentos").select("provedor_id, pedidos(codigo)").eq("id", pagamentoId).single();
  if (!pg?.provedor_id) throw new Error("Pagamento não encontrado");

  const corpo = JSON.stringify({ eventoId: randomUUID(), provedorId: pg.provedor_id, status });
  const headers = new Headers({ "x-r7-assinatura": assinar(corpo) });
  await processarWebhook("mock", headers, corpo);
  revalidatePath(`/pedido/${(pg.pedidos as unknown as { codigo: string }).codigo}`);
}
