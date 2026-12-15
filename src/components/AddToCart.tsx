"use client";
import { useState } from "react";
import { useCart, type ItemCarrinho } from "./cart";
import { faixaPara, proximaFaixa } from "@/lib/pricing";
import { moeda } from "@/lib/format";

export function AddToCart({ produto, estoque }: { produto: Omit<ItemCarrinho, "quantidade">; estoque: number }) {
  const { adicionar } = useCart();
  const [qtd, setQtd] = useState(1);
  const [ok, setOk] = useState(false);
  const faixa = faixaPara(produto.faixas, qtd);
  const prox = proximaFaixa(produto.faixas, qtd);

  if (estoque <= 0) return <p className="font-semibold text-red-600">Sem estoque no momento.</p>;

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center gap-2">
        <button className="btn-claro" onClick={() => setQtd(Math.max(1, qtd - 1))}>−</button>
        <input type="number" min={1} max={estoque} value={qtd}
          onChange={(e) => setQtd(Math.min(estoque, Math.max(1, Number(e.target.value) || 1)))}
          className="input w-24 text-center" />
        <button className="btn-claro" onClick={() => setQtd(Math.min(estoque, qtd + 1))}>+</button>
        <button className="btn-claro text-xs" onClick={() => setQtd(Math.min(estoque, produto.qtd_caixa))}>
          Caixa ({produto.qtd_caixa})
        </button>
      </div>
      <div className="text-sm">
        {faixa ? <>Unitário: <strong>{moeda(faixa.preco_final)}</strong> · Total: <strong>{moeda(faixa.preco_final * qtd)}</strong></> : null}
      </div>
      {prox ? (
        <p className="text-xs text-zinc-600">
          Leve {prox.qtd_min - qtd} a mais e pague {moeda(prox.preco_final)} por unidade.
        </p>
      ) : null}
      <button className="btn-amarelo w-full" onClick={() => { adicionar(produto, qtd); setOk(true); }}>
        Adicionar ao carrinho
      </button>
      {ok ? <p className="text-xs text-green-700">Adicionado. <a href="/carrinho" className="underline">Ver carrinho</a></p> : null}
    </div>
  );
}
