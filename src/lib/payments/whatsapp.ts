import { randomUUID } from "node:crypto";
import type { CobrancaInput, CobrancaResultado, EventoWebhook, PaymentProvider, StatusPagamento } from "./types";

/** Horas que o pedido fica reservado. Tem que bater com a migration _expirar_pedidos_48h (pg_cron). */
export const RESERVA_HORAS = 48;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Sem gateway: o pedido é criado no banco (preço e estoque reservados) e o cliente
 * envia o resumo pelo WhatsApp da loja. O pagamento é combinado na conversa e
 * confirmado manualmente no painel (/admin/pedidos).
 *
 * Configuração: WHATSAPP_NUMERO com DDI + DDD + número, só dígitos (ex.: 5511999998888).
 */
export class WhatsAppProvider implements PaymentProvider {
  readonly nome = "whatsapp";
  readonly automatico = false;

  async criarCobranca(i: CobrancaInput): Promise<CobrancaResultado> {
    const numero = (process.env.WHATSAPP_NUMERO ?? "").replace(/\D/g, "");
    if (numero.length < 12) throw new Error("WHATSAPP_NUMERO não configurado (use DDI+DDD+número, ex.: 5511999998888)");
    return {
      provedorId: `wa_${randomUUID()}`,
      status: "pendente",
      checkoutUrl: `https://wa.me/${numero}?text=${encodeURIComponent(montarMensagem(i))}`,
    };
  }

  async consultar(): Promise<StatusPagamento> {
    return "pendente";
  }

  async interpretarWebhook(): Promise<EventoWebhook> {
    throw new Error("O provedor WhatsApp não recebe webhook: confirme o pagamento no painel");
  }
}

/** Saudação pelo horário de Brasília (não depende do fuso do servidor). */
export function saudacao(agora = new Date()) {
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" }).format(agora));
  return hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
}

/**
 * Modelo definido pelo Pablo: saudação + R7 Distribuidor, pedido com produtos e valores,
 * soma total no final.
 */
export function montarMensagem(i: CobrancaInput, agora = new Date()) {
  const r = i.resumo;
  const linhas = [
    `${saudacao(agora)}, R7 Distribuidor!`,
    `Gostaria de fechar meu pedido *${i.pedidoCodigo}*:`,
    "",
    ...(r?.itens ?? []).map(
      (it) => `• ${it.quantidade}x ${it.nome} - ${brl(it.precoUnitario)} cada = ${brl(it.precoUnitario * it.quantidade)}`,
    ),
    "",
  ];
  if (r?.endereco && r.endereco !== "a combinar") linhas.push(`Entrega: ${r.endereco}`, "");
  if (r && r.desconto > 0) linhas.push(`Subtotal: ${brl(r.subtotal)}`, `Desconto: -${brl(r.desconto)}`);
  linhas.push(`*Total: ${brl(i.valor)}*`);
  return linhas.join("\n");
}

/** Link wa.me com a mensagem padrão. Null se WHATSAPP_NUMERO não estiver configurado. */
export function linkWhatsApp(pedido: {
  codigo: string; total: number; subtotal: number; desconto: number;
  itens: NonNullable<CobrancaInput["resumo"]>["itens"];
  entrega?: string;
}) {
  const numero = (process.env.WHATSAPP_NUMERO ?? "").replace(/\D/g, "");
  if (numero.length < 12) return null;
  const texto = montarMensagem({
    pagamentoId: 0, pedidoCodigo: pedido.codigo, valor: pedido.total, metodo: "pix", parcelas: 1,
    cliente: { nome: "", email: "", documento: "" }, urlRetorno: "",
    resumo: { itens: pedido.itens, subtotal: pedido.subtotal, desconto: pedido.desconto, endereco: pedido.entrega ?? "", documento: "" },
  });
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
