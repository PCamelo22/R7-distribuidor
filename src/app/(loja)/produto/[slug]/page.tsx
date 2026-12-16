import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { midiaUrl, moeda, videoEmbed } from "@/lib/format";
import type { Midia, ProdutoLoja } from "@/lib/types";
import { Galeria } from "@/components/Galeria";
import { AddToCart } from "@/components/AddToCart";

export async function generateMetadata({ params }: PageProps<"/produto/[slug]">) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("v_produtos_loja").select("nome").eq("slug", slug).single();
  return { title: data?.nome ?? "Produto" };
}

export default async function Produto({ params }: PageProps<"/produto/[slug]">) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: p } = await supabase.from("v_produtos_loja").select("*").eq("slug", slug).single<ProdutoLoja>();
  if (!p) notFound();
  const { data: midias } = await supabase.from("produto_midias").select("*").eq("produto_id", p.id).order("ordem");

  const itens = ((midias ?? []) as Midia[]).map((m) => ({
    id: m.id,
    tipo: m.tipo,
    // vídeo externo só entra como embed do YouTube/Vimeo; qualquer outro link é descartado
    src: m.tipo === "video" && m.url_externa ? videoEmbed(m.url_externa) ?? "" : midiaUrl(m.storage_path) ?? m.url_externa ?? "",
    externo: !!m.url_externa,
    alt: m.alt ?? p.nome,
  })).filter((m) => m.src);
  const faixas = p.faixas ?? [];

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Galeria itens={itens} />
      <div className="space-y-5">
        <div>
          <p className="text-xs text-zinc-500">{p.categoria_nome} · SKU {p.sku}</p>
          <h1 className="text-2xl font-bold">{p.nome}</h1>
          {p.marca ? <p className="text-sm text-zinc-500">{p.marca}</p> : null}
        </div>

        <div className="card overflow-x-auto"><table className="tabela">
          <thead><tr><th>Quantidade</th><th>Preço unitário</th></tr></thead>
          <tbody>
            {faixas.map((f, i) => {
              const ate = faixas[i + 1]?.qtd_min ? faixas[i + 1].qtd_min - 1 : null;
              const promo = f.preco_final < f.preco_tabela;
              return (
                <tr key={f.qtd_min}>
                  <td>{f.qtd_min === 1 ? "Varejo" : "Atacado"}: {f.qtd_min}{ate ? ` a ${ate}` : "+"} un.</td>
                  <td>
                    {promo ? <span className="mr-2 text-xs text-zinc-400 line-through">{moeda(f.preco_tabela)}</span> : null}
                    <strong>{moeda(f.preco_final)}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>

        <AddToCart
          produto={{ produto_id: p.id, slug: p.slug, nome: p.nome, capa: midiaUrl(p.capa_path) ?? p.capa_url, qtd_caixa: p.qtd_caixa, faixas }}
          estoque={p.estoque}
        />
        <p className="text-xs text-zinc-500">Caixa fechada com {p.qtd_caixa} un. Estoque: {p.estoque} un.</p>

        {p.specs?.length ? (
          <ul className="list-inside list-disc space-y-1 text-sm text-zinc-700">
            {p.specs.map((s) => <li key={s}>{s}</li>)}
          </ul>
        ) : null}
        {p.descricao ? <p className="whitespace-pre-line text-sm text-zinc-700">{p.descricao}</p> : null}
      </div>
    </div>
  );
}
