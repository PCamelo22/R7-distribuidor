import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FormItemPromocao, FormPromocao } from "@/components/admin/forms";
import { excluirPromocao, removerItemPromocao } from "../../actions";
import { moeda } from "@/lib/format";

export default async function Promocao({ params }: PageProps<"/admin/promocoes/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: p } = await supabase.from("promocoes")
    .select("*, promocao_itens(*, produtos(sku, nome, produto_precos(qtd_min, preco)))").eq("id", id).single();
  if (!p) notFound();
  type Item = { produto_id: number; desconto_pct: number | null; preco_fixo: number | null; aplica_atacado: boolean;
    produtos: { sku: string; nome: string; produto_precos: { qtd_min: number; preco: number }[] } };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{p.nome}</h1>
        <form action={excluirPromocao.bind(null, p.id)}><button className="btn-perigo">Excluir</button></form>
      </div>
      <FormPromocao p={p} />
      <section className="card space-y-4 p-5">
        <h2 className="font-bold">Produtos na promoção</h2>
        <FormItemPromocao promocaoId={p.id} />
        <div className="overflow-x-auto"><table className="tabela">
          <thead><tr><th>SKU</th><th>Produto</th><th>Varejo normal</th><th>Desconto</th><th>Atacado</th><th></th></tr></thead>
          <tbody>
            {(p.promocao_itens as Item[]).map((i) => (
              <tr key={i.produto_id}>
                <td className="font-mono text-xs">{i.produtos.sku}</td>
                <td>{i.produtos.nome}</td>
                <td>{moeda(i.produtos.produto_precos.find((x) => x.qtd_min === 1)?.preco)}</td>
                <td>{i.desconto_pct ? `${i.desconto_pct}%` : `${moeda(i.preco_fixo)} fixo`}</td>
                <td>{i.aplica_atacado ? "Sim" : "Não"}</td>
                <td><form action={removerItemPromocao.bind(null, p.id, i.produto_id)}><button className="text-xs text-red-600">remover</button></form></td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="text-xs text-zinc-500">Se um produto estiver em mais de uma promoção ao mesmo tempo, vale o menor preço. A promoção nunca deixa o preço acima do de tabela.</p>
      </section>
    </div>
  );
}
