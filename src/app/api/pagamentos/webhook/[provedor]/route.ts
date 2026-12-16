import { processarWebhook } from "@/lib/payments/service";
import { provedorAtual } from "@/lib/payments";

// Endpoint que o gateway chama: POST /api/pagamentos/webhook/mercadopago (ou pagarme...)
// Só o provedor ativo (PAYMENT_PROVIDER) é aceito: o mock e os outros respondem 404 em produção.
export async function POST(request: Request, ctx: RouteContext<"/api/pagamentos/webhook/[provedor]">) {
  const { provedor } = await ctx.params;
  if (provedor !== provedorAtual() || provedor === "whatsapp") {
    return Response.json({ ok: false }, { status: 404 });
  }
  const corpo = await request.text();   // texto cru: a assinatura é calculada sobre ele
  if (corpo.length > 64 * 1024) return Response.json({ ok: false }, { status: 413 });
  try {
    const r = await processarWebhook(provedor, request.headers, corpo);
    return Response.json({ ok: true, resultado: r });
  } catch (e) {
    const msg = String(e);
    const invalido = /Assinatura|Payload|desconhecido|JSON/.test(msg);
    console.error("[webhook]", provedor, msg);
    // Detalhe do erro só no log do servidor. 500 faz o gateway reenviar.
    return Response.json({ ok: false, erro: invalido ? "requisição inválida" : "erro interno" }, { status: invalido ? 400 : 500 });
  }
}
