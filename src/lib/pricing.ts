import type { Faixa } from "./types";

/** Faixa aplicada para a quantidade: maior qtd_min <= quantidade. Mesma regra da função SQL preco_item. */
export function faixaPara(faixas: Faixa[] | null | undefined, qtd: number): Faixa | null {
  if (!faixas?.length) return null;
  return [...faixas].sort((a, b) => b.qtd_min - a.qtd_min).find((f) => f.qtd_min <= qtd) ?? null;
}

/** Quanto falta para a próxima faixa (para mostrar "leve mais X e pague Y"). */
export function proximaFaixa(faixas: Faixa[] | null | undefined, qtd: number): Faixa | null {
  if (!faixas?.length) return null;
  return [...faixas].sort((a, b) => a.qtd_min - b.qtd_min).find((f) => f.qtd_min > qtd) ?? null;
}
