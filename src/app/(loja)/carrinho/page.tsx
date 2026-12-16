"use client";
import Link from "next/link";
import { useCart } from "@/components/cart";
import { faixaPara, proximaFaixa } from "@/lib/pricing";
import { moeda } from "@/lib/format";

export default function Carrinho() {
  const { itens, alterar, remover, totalEstimado } = useCart();
  if (!itens.length) {
    return <div className="py-20 text-center"><p className="mb-4">Seu carrinho está vazio.</p><Link href="/" className="btn-primario">Ver produtos</Link></div>;
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card divide-y divide-zinc-100">
        {itens.map((i) => {
          const f = faixaPara(i.faixas, i.quantidade);
          const prox = proximaFaixa(i.faixas, i.quantidade);
          return (
            <div key={i.produto_id} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap sm:gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.capa ? <img src={i.capa} alt="" className="h-16 w-16 rounded bg-r7-cinza object-contain" /> : <div className="h-16 w-16 rounded bg-r7-cinza" />}
              <div className="min-w-0 flex-1 basis-[calc(100%-5rem)] sm:basis-auto">
                <Link href={`/produto/${i.slug}`} className="text-sm font-medium hover:underline">{i.nome}</Link>
                <p className="text-xs text-zinc-500">
                  {f?.qtd_min === 1 ? "Preço de varejo" : `Faixa de atacado (${f?.qtd_min}+ un.)`} · {moeda(f?.preco_final)} / un.
                </p>
                {prox ? <p className="text-xs text-amber-700">Mais {prox.qtd_min - i.quantidade} un. e o preço cai para {moeda(prox.preco_final)}.</p> : null}
              </div>
              <input type="number" min={1} value={i.quantidade} onChange={(e) => alterar(i.produto_id, Number(e.target.value) || 1)} className="input w-20 text-center" />
              <div className="w-28 text-right font-semibold">{moeda((f?.preco_final ?? 0) * i.quantidade)}</div>
              <button onClick={() => remover(i.produto_id)} className="text-xs text-zinc-400 hover:text-red-600">Remover</button>
            </div>
          );
        })}
      </div>
      <aside className="card h-fit space-y-3 p-4">
        <div className="flex justify-between"><span>Total estimado</span><strong>{moeda(totalEstimado)}</strong></div>
        <p className="text-xs text-zinc-500">O valor final é confirmado no checkout com preço e estoque atualizados.</p>
        <Link href="/checkout" className="btn-primario w-full">Finalizar compra</Link>
      </aside>
    </div>
  );
}
