export type Faixa = { qtd_min: number; preco_tabela: number; preco_final: number };

/** Linha da view v_produtos_loja */
export type ProdutoLoja = {
  id: number;
  sku: string;
  slug: string;
  nome: string;
  descricao: string | null;
  specs: string[];
  qtd_caixa: number;
  estoque: number;
  categoria_slug: string;
  categoria_nome: string;
  departamento_slug: string;
  marca: string | null;
  capa_path: string | null;
  capa_url: string | null;
  varejo_tabela: number | null;
  varejo_final: number | null;
  promocao_id: number | null;
  promocao_fim: string | null;
  atacado_desde: number | null;
  faixas: Faixa[] | null;
};

export type Midia = {
  id: number;
  produto_id: number;
  tipo: "imagem" | "video";
  storage_path: string | null;
  url_externa: string | null;
  alt: string | null;
  ordem: number;
};

export type StatusPedido =
  | "aguardando_pagamento" | "pago" | "separando" | "enviado" | "entregue" | "cancelado" | "expirado";

export const STATUS_PEDIDO: Record<StatusPedido, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pago",
  separando: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  expirado: "Expirado",
};
