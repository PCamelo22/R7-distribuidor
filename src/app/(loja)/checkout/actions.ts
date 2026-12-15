"use server";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { iniciarPagamento } from "@/lib/payments/service";

const Entrada = z.object({
  itens: z.array(z.object({ produto_id: z.number().int().positive(), quantidade: z.number().int().positive() })).min(1),
  endereco_id: z.number().int().positive(),
  metodo: z.enum(["pix", "boleto", "cartao"]),
  parcelas: z.number().int().min(1).max(12).default(1),
});

/** Cria o pedido (preço e estoque validados no banco) e abre a cobrança no provedor. */
export async function finalizarCompra(entrada: z.input<typeof Entrada>) {
  const { supabase, user } = await getUser();
  if (!user) return { erro: "Faça login para finalizar." };
  const r = Entrada.safeParse(entrada);
  if (!r.success) return { erro: "Dados do pedido inválidos." };

  const { data: pedidoId, error } = await supabase.rpc("criar_pedido", {
    p_itens: r.data.itens,
    p_endereco_id: r.data.endereco_id,
  });
  if (error) return { erro: error.message };

  try {
    const pg = await iniciarPagamento(pedidoId as number, r.data.metodo, r.data.parcelas);
    return { codigo: pg.codigo };
  } catch (e) {
    // O pedido existe; o cliente pode tentar pagar de novo pela tela do pedido.
    const { data } = await supabase.from("pedidos").select("codigo").eq("id", pedidoId).single();
    return { codigo: data?.codigo as string, aviso: String(e) };
  }
}
