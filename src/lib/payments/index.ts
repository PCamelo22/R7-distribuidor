import "server-only";
import { MockProvider } from "./mock";
import { WhatsAppProvider } from "./whatsapp";
import type { PaymentProvider } from "./types";

const provedores: Record<string, () => PaymentProvider> = {
  mock: () => new MockProvider(),
  whatsapp: () => new WhatsAppProvider(),
  // mercadopago: () => new MercadoPagoProvider(process.env.MP_ACCESS_TOKEN!),
  // pagarme: () => new PagarmeProvider(process.env.PAGARME_SECRET_KEY!),
};

export function getProvider(nome = process.env.PAYMENT_PROVIDER ?? "mock"): PaymentProvider {
  const fabrica = provedores[nome];
  if (!fabrica) throw new Error(`Provedor de pagamento desconhecido: ${nome}`);
  return fabrica();
}

export const provedorAtual = () => process.env.PAYMENT_PROVIDER ?? "mock";
