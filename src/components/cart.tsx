"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Faixa } from "@/lib/types";
import { faixaPara } from "@/lib/pricing";

// O carrinho guarda só o necessário para exibir. O preço que vale é recalculado no banco (criar_pedido).
export type ItemCarrinho = {
  produto_id: number;
  slug: string;
  nome: string;
  capa: string | null;
  qtd_caixa: number;
  faixas: Faixa[];
  quantidade: number;
};

type Ctx = {
  itens: ItemCarrinho[];
  adicionar: (item: Omit<ItemCarrinho, "quantidade">, qtd: number) => void;
  alterar: (produto_id: number, qtd: number) => void;
  remover: (produto_id: number) => void;
  limpar: () => void;
  totalItens: number;
  totalEstimado: number;
};

const CartCtx = createContext<Ctx | null>(null);
const CHAVE = "r7-carrinho";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [itens, setItens] = useState<ItemCarrinho[]>([]);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hidratação do localStorage
      if (salvo) setItens(JSON.parse(salvo));
    } catch {}
  }, []);

  const salvar = useCallback((novo: ItemCarrinho[]) => {
    setItens(novo);
    localStorage.setItem(CHAVE, JSON.stringify(novo));
  }, []);

  const value = useMemo<Ctx>(() => {
    const adicionar: Ctx["adicionar"] = (item, qtd) => {
      const atual = itens.find((i) => i.produto_id === item.produto_id);
      salvar(atual
        ? itens.map((i) => (i.produto_id === item.produto_id ? { ...i, ...item, quantidade: i.quantidade + qtd } : i))
        : [...itens, { ...item, quantidade: qtd }]);
    };
    const alterar: Ctx["alterar"] = (id, qtd) =>
      salvar(qtd <= 0 ? itens.filter((i) => i.produto_id !== id) : itens.map((i) => (i.produto_id === id ? { ...i, quantidade: qtd } : i)));
    const remover: Ctx["remover"] = (id) => salvar(itens.filter((i) => i.produto_id !== id));
    const limpar = () => salvar([]);
    const totalItens = itens.reduce((s, i) => s + i.quantidade, 0);
    const totalEstimado = itens.reduce((s, i) => s + (faixaPara(i.faixas, i.quantidade)?.preco_final ?? 0) * i.quantidade, 0);
    return { itens, adicionar, alterar, remover, limpar, totalItens, totalEstimado };
  }, [itens, salvar]);

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart fora do CartProvider");
  return c;
}
