// Contrato que todo gateway de pagamento precisa cumprir.
// Para plugar Mercado Pago / Pagar.me / Stripe: criar uma classe que implementa PaymentProvider
// e registrar em ./index.ts. Nada mais no sistema muda.

export type MetodoPagamento = "pix" | "boleto" | "cartao";
export type StatusPagamento = "pendente" | "aprovado" | "recusado" | "expirado" | "estornado";

export type CobrancaInput = {
  pagamentoId: number;          // id interno (vai como referência externa no gateway)
  pedidoCodigo: string;
  valor: number;                // em reais
  metodo: MetodoPagamento;
  parcelas: number;
  cliente: { nome: string; email: string; documento: string };
  cartaoToken?: string;         // token gerado no navegador pelo SDK do gateway (nunca o número do cartão)
  urlRetorno: string;
  /** Detalhes do pedido, para provedores que montam um resumo (ex.: WhatsApp). */
  resumo?: {
    itens: { sku: string; nome: string; quantidade: number; precoUnitario: number; faixaQtdMin: number }[];
    subtotal: number;
    desconto: number;
    endereco: string;
    documento: string;
  };
};

export type CobrancaResultado = {
  provedorId: string;           // id da cobrança no gateway
  status: StatusPagamento;
  pixCopiaCola?: string;
  boletoUrl?: string;
  checkoutUrl?: string;         // quando o gateway usa página de pagamento própria
  expiraEm?: Date;
};

export type EventoWebhook = {
  eventoId: string;             // id único do evento (idempotência)
  provedorId: string;           // id da cobrança
  status: StatusPagamento;
};

export interface PaymentProvider {
  readonly nome: string;
  /** false = não há gateway: a confirmação do pagamento é feita manualmente no painel. */
  readonly automatico: boolean;
  criarCobranca(input: CobrancaInput): Promise<CobrancaResultado>;
  consultar(provedorId: string): Promise<StatusPagamento>;
  /** Valida a assinatura e traduz o webhook do gateway para o formato interno. Lança erro se inválido. */
  interpretarWebhook(headers: Headers, corpo: string): Promise<EventoWebhook>;
}
