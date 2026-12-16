import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { CobrancaInput, CobrancaResultado, EventoWebhook, PaymentProvider, StatusPagamento } from "./types";

/**
 * Gateway falso para desenvolvimento.
 * - Pix e boleto nascem "pendente"; a tela do pedido tem um botão que dispara o webhook simulado.
 * - Cartão aprova na hora, exceto valores terminados em ,13 (para testar recusa).
 * - O webhook é assinado com HMAC-SHA256 (header x-r7-assinatura), como um gateway real faria.
 */
export class MockProvider implements PaymentProvider {
  readonly nome = "mock";
  readonly automatico = true;

  async criarCobranca(i: CobrancaInput): Promise<CobrancaResultado> {
    const provedorId = `mock_${randomUUID()}`;
    if (i.metodo === "pix") {
      return {
        provedorId,
        status: "pendente",
        pixCopiaCola: `00020126580014BR.GOV.BCB.PIX0136${provedorId.slice(5, 41)}5204000053039865406${i.valor.toFixed(2)}5802BR5913R7 DISTRIBUIDOR6009SAO PAULO62070503***6304MOCK`,
        expiraEm: new Date(Date.now() + 30 * 60 * 1000),
      };
    }
    if (i.metodo === "boleto") {
      return {
        provedorId,
        status: "pendente",
        boletoUrl: `${i.urlRetorno}?boleto=${provedorId}`,
        expiraEm: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      };
    }
    const recusa = Math.round(i.valor * 100) % 100 === 13;
    return { provedorId, status: recusa ? "recusado" : "aprovado" };
  }

  async consultar(): Promise<StatusPagamento> {
    return "pendente";
  }

  async interpretarWebhook(headers: Headers, corpo: string): Promise<EventoWebhook> {
    const assinatura = headers.get("x-r7-assinatura") ?? "";
    const esperada = assinar(corpo);
    const a = Buffer.from(assinatura);
    const b = Buffer.from(esperada);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("Assinatura inválida");
    const json = JSON.parse(corpo) as EventoWebhook;
    if (!json.eventoId || !json.provedorId || !json.status) throw new Error("Payload inválido");
    return json;
  }
}

export function assinar(corpo: string) {
  const segredo = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!segredo) throw new Error("PAYMENT_WEBHOOK_SECRET não configurado");
  if (process.env.NODE_ENV === "production" && (segredo.length < 32 || segredo === "troque-este-segredo")) {
    throw new Error("PAYMENT_WEBHOOK_SECRET fraco: use pelo menos 32 caracteres aleatórios");
  }
  return createHmac("sha256", segredo).update(corpo).digest("hex");
}
