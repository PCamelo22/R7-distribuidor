import { processarWebhook } from "@/lib/payments/service";

// Endpoint que o gateway chama: POST /api/pagamentos/webhook/mercadopago (ou mock, pagarme...)
export async function POST(request: Request, ctx: RouteContext<"/api/pagamentos/webhook/[provedor]">) {
  const { provedor } = await ctx.params;
  const corpo = await request.text();   // texto cru: a assinatura é calculada sobre ele
  try {
    const r = await processarWebhook(provedor, request.headers, corpo);
    return Response.json({ ok: true, resultado: r });
  } catch (e) {
    const msg = String(e);
    const status = /Assinatura|Payload|desconhecido/.test(msg) ? 400 : 500;   // 500 faz o gateway reenviar
    return Response.json({ ok: false, erro: msg }, { status });
  }
}
