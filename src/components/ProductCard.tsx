import Link from "next/link";
import type { ProdutoLoja } from "@/lib/types";
import { midiaUrl, moeda } from "@/lib/format";

export function ProductCard({ p }: { p: ProdutoLoja }) {
  const img = midiaUrl(p.capa_path) ?? p.capa_url;
  const emPromo = p.promocao_id && p.varejo_final != null && p.varejo_tabela != null && p.varejo_final < p.varejo_tabela;
  return (
    <Link
      href={`/produto/${p.slug}`}
      className="card group flex flex-col overflow-hidden transition hover:border-r7-preto hover:shadow-[0_0_0_2px_var(--color-r7-amarelo)]"
    >
      <div className="relative aspect-square bg-r7-cinza">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={p.nome} className="h-full w-full object-contain p-4" loading="lazy" />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl font-black text-zinc-300">R7</div>
        )}
        {emPromo ? (
          <span className="absolute left-2 top-2 rounded bg-r7-amarelo px-2 py-0.5 text-xs font-bold">Promoção</span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-xs text-zinc-500">{p.categoria_nome}</span>
        <h3 className="line-clamp-2 text-sm font-medium">{p.nome}</h3>
        <div className="mt-auto pt-2">
          {emPromo ? <div className="text-xs text-zinc-400 line-through">{moeda(p.varejo_tabela)}</div> : null}
          <div className="text-lg font-bold">{moeda(p.varejo_final)} <span className="text-xs font-normal text-zinc-500">varejo</span></div>
          {p.atacado_desde ? (
            <div className="text-xs text-zinc-600">
              Atacado a partir de <strong>{moeda(p.atacado_desde)}</strong>
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ produtos }: { produtos: ProdutoLoja[] }) {
  if (!produtos.length) return <p className="text-sm text-zinc-500">Nenhum produto encontrado.</p>;
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {produtos.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
