"use server";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { iniciarPagamento } from "@/lib/payments/service";
import { createServiceClient } from "@/lib/supabase/service";
import { provedorAtual } from "@/lib/payments";
import { cnpjValido, cpfValido, soDigitos } from "@/lib/documento";
import { captchaValido } from "@/lib/turnstile";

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

const EntradaVisitante = z.object({
  itens: Entrada.shape.itens,
  nome: z.string().trim().min(2, "Informe seu nome.").max(80),
  whatsapp: z.string().transform(soDigitos).refine((t) => /^(55)?[1-9]\d(\d{8}|9\d{8})$/.test(t), "WhatsApp inválido: use DDD + número."),
  documento: z.string().transform(soDigitos).refine((d) => d === "" || cpfValido(d) || cnpjValido(d), "CPF ou CNPJ inválido.").optional(),
  metodo: Entrada.shape.metodo,
  captcha: z.string().max(2048).nullish(),
  endereco: z.object({
    cep: z.string().transform(soDigitos).refine((c) => c.length === 8, "CEP inválido."),
    logradouro: z.string().trim().min(2, "Informe a rua.").max(120),
    numero: z.string().trim().min(1, "Informe o número.").max(20),
    complemento: z.string().trim().max(60).optional(),
    bairro: z.string().trim().min(2, "Informe o bairro.").max(80),
    cidade: z.string().trim().min(2, "Informe a cidade.").max(80),
    uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF inválida."),
  }).optional(),
});

/**
 * Pedido sem cadastro (só no modo WhatsApp). O estoque NÃO é reservado: ele baixa quando
 * a R7 confirma o pagamento no painel. A página do pedido só abre com o token secreto.
 */
export async function finalizarCompraVisitante(entrada: z.input<typeof EntradaVisitante>) {
  if (provedorAtual() !== "whatsapp") return { erro: "Faça login para finalizar." };
  const r = EntradaVisitante.safeParse(entrada);
  if (!r.success) return { erro: r.error.issues[0]?.message ?? "Dados inválidos." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  if (!(await captchaValido(r.data.captcha, ip))) {
    return { erro: "Não conseguimos confirmar que você não é um robô. Recarregue a página e tente de novo.", captcha: true };
  }
  const db = createServiceClient();
  const { data, error } = await db.rpc("criar_pedido_visitante", {
    p_itens: r.data.itens,
    p_nome: r.data.nome,
    p_whatsapp: r.data.whatsapp,
    p_documento: r.data.documento || null,
    p_ip: ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null,
  });
  if (error) return { erro: error.message };
  const pedido = (data as { id: number; codigo: string; acesso_token: string }[])[0];
  if (r.data.endereco) {
    // Endereço de entrega do visitante (opcional). O frete é combinado na conversa.
    const { complemento, ...e } = r.data.endereco;
    await db.from("pedidos").update({ endereco: { ...e, complemento: complemento || null } }).eq("id", pedido.id);
  }
  const url = `/pedido/${pedido.codigo}?t=${pedido.acesso_token}`;

  try {
    await iniciarPagamento(pedido.id, r.data.metodo);
  } catch (e) {
    return { url, aviso: String(e) };
  }
  return { url };
}
