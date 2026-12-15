"use client";
import { Form } from "@/components/Form";
import { useActionState, useState } from "react";
import { salvarProduto } from "@/app/admin/actions";
import { Msg } from "./Msg";

type Cat = { id: number; nome: string; departamentos: { nome: string } | null };
export type ProdutoEdit = {
  id: number; sku: string; categoria_id: number; marca: string | null; nome: string; slug: string;
  descricao: string | null; specs: string[]; qtd_caixa: number; estoque: number; peso_g: number | null;
  status: string; faixas: { qtd_min: number; preco: number }[];
};

export function ProdutoForm({ categorias, produto }: { categorias: Cat[]; produto?: ProdutoEdit }) {
  const [estado, acao, pend] = useActionState(salvarProduto, null);
  const [faixas, setFaixas] = useState<{ qtd_min: number; preco: string }[]>(
    produto?.faixas.length
      ? produto.faixas.map((f) => ({ qtd_min: f.qtd_min, preco: String(f.preco) }))
      : [1, 5, 20, 50].map((q) => ({ qtd_min: q, preco: "" })),
  );

  return (
    <Form action={acao} className="card grid gap-4 p-5 md:grid-cols-4">
      {produto ? <input type="hidden" name="id" value={produto.id} /> : null}
      <div><label className="label">SKU</label><input name="sku" required defaultValue={produto?.sku} className="input" /></div>
      <div className="md:col-span-3"><label className="label">Nome</label><input name="nome" required defaultValue={produto?.nome} className="input" /></div>
      <div className="md:col-span-2">
        <label className="label">Categoria</label>
        <select name="categoria_id" required defaultValue={produto?.categoria_id} className="input">
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.departamentos?.nome} › {c.nome}</option>)}
        </select>
      </div>
      <div><label className="label">Marca</label><input name="marca" defaultValue={produto?.marca ?? ""} className="input" /></div>
      <div>
        <label className="label">Status</label>
        <select name="status" defaultValue={produto?.status ?? "rascunho"} className="input">
          <option value="rascunho">Rascunho (não aparece)</option><option value="ativo">Ativo</option><option value="inativo">Inativo</option>
        </select>
      </div>
      <div><label className="label">Unidades por caixa</label><input name="qtd_caixa" type="number" min={1} required defaultValue={produto?.qtd_caixa ?? 1} className="input" /></div>
      <div><label className="label">Estoque</label><input name="estoque" type="number" min={0} required defaultValue={produto?.estoque ?? 0} className="input" /></div>
      <div><label className="label">Peso (g)</label><input name="peso_g" type="number" min={1} defaultValue={produto?.peso_g ?? ""} className="input" /></div>
      <div><label className="label">URL (opcional)</label><input name="slug" defaultValue={produto?.slug} placeholder="gerada pelo nome" className="input" /></div>

      <fieldset className="md:col-span-4">
        <label className="label">Faixas de preço (a de 1 unidade é o varejo)</label>
        <div className="space-y-2">
          {faixas.map((f, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="w-20 text-xs text-zinc-500">{i === 0 ? "Varejo" : `Atacado ${i}`}</span>
              <span className="text-sm">a partir de</span>
              <input name="faixa_qtd" type="number" min={1} value={f.qtd_min} readOnly={i === 0}
                onChange={(e) => setFaixas(faixas.map((x, j) => (j === i ? { ...x, qtd_min: Number(e.target.value) } : x)))}
                className="input w-24" />
              <span className="text-sm">un. por R$</span>
              <input name="faixa_preco" inputMode="decimal" value={f.preco} required={i === 0}
                onChange={(e) => setFaixas(faixas.map((x, j) => (j === i ? { ...x, preco: e.target.value } : x)))}
                className="input w-32" />
              {i > 0 ? <button type="button" onClick={() => setFaixas(faixas.filter((_, j) => j !== i))} className="text-xs text-red-600">remover</button> : null}
            </div>
          ))}
          <button type="button" onClick={() => setFaixas([...faixas, { qtd_min: (faixas.at(-1)?.qtd_min ?? 1) * 2, preco: "" }])} className="btn-claro text-xs">
            + faixa
          </button>
        </div>
      </fieldset>

      <div className="md:col-span-2"><label className="label">Especificações (uma por linha)</label><textarea name="specs" rows={5} defaultValue={produto?.specs.join("\n")} className="input" /></div>
      <div className="md:col-span-2"><label className="label">Descrição</label><textarea name="descricao" rows={5} defaultValue={produto?.descricao ?? ""} className="input" /></div>

      <div className="flex items-center gap-3 md:col-span-4">
        <button disabled={pend} className="btn-primario">{pend ? "Salvando..." : "Salvar produto"}</button>
        <Msg estado={estado} />
      </div>
    </Form>
  );
}
