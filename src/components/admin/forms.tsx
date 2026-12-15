"use client";
import { Form } from "@/components/Form";
import { useActionState, useState } from "react";
import { adicionarItemPromocao, adicionarItemSecao, salvarBanner, salvarPromocao, salvarSecao } from "@/app/admin/actions";
import { createClient } from "@/lib/supabase/client";
import { Msg } from "./Msg";

const local = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function FormPromocao({ p }: { p?: { id: number; nome: string; inicio: string; fim: string; ativo: boolean } }) {
  const [estado, acao, pend] = useActionState(salvarPromocao, null);
  return (
    <Form action={acao} className="card grid gap-3 p-5 md:grid-cols-5">
      {p ? <input type="hidden" name="id" value={p.id} /> : null}
      <div className="md:col-span-2"><label className="label">Nome</label><input name="nome" required defaultValue={p?.nome} className="input" /></div>
      <div><label className="label">Início</label><input name="inicio" type="datetime-local" required defaultValue={local(p?.inicio)} className="input" /></div>
      <div><label className="label">Fim</label><input name="fim" type="datetime-local" required defaultValue={local(p?.fim)} className="input" /></div>
      <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="ativo" defaultChecked={p?.ativo ?? true} /> Ativa</label>
      <div className="flex items-center gap-3 md:col-span-5"><button disabled={pend} className="btn-primario">{p ? "Salvar" : "Criar promoção"}</button><Msg estado={estado} /></div>
    </Form>
  );
}

export function FormItemPromocao({ promocaoId }: { promocaoId: number }) {
  const [estado, acao, pend] = useActionState(adicionarItemPromocao, null);
  return (
    <Form action={acao} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="promocao_id" value={promocaoId} />
      <div><label className="label">SKU</label><input name="sku" required className="input w-36" /></div>
      <div><label className="label">Tipo</label><select name="tipo" className="input w-40"><option value="pct">% de desconto</option><option value="fixo">Preço fixo (R$)</option></select></div>
      <div><label className="label">Valor</label><input name="valor" required inputMode="decimal" className="input w-28" /></div>
      <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="aplica_atacado" /> Vale também no atacado</label>
      <button disabled={pend} className="btn-claro">Adicionar</button>
      <Msg estado={estado} />
    </Form>
  );
}

export function FormBanner() {
  const [estado, acao, pend] = useActionState(salvarBanner, null);
  const [img, setImg] = useState("");
  const [enviando, setEnviando] = useState(false);
  async function upload(f?: File) {
    if (!f) return;
    setEnviando(true);
    const path = `banners/${crypto.randomUUID()}.${f.name.split(".").pop()}`;
    const { error } = await createClient().storage.from("midias").upload(path, f, { contentType: f.type });
    setEnviando(false);
    if (!error) setImg(path);
  }
  return (
    <Form action={acao} className="grid gap-3 md:grid-cols-4">
      <div className="md:col-span-2"><label className="label">Título</label><input name="titulo" className="input" /></div>
      <div className="md:col-span-2"><label className="label">Subtítulo</label><input name="subtitulo" className="input" /></div>
      <div className="md:col-span-2"><label className="label">Link (ex.: /departamento/aud ou /produto/...)</label><input name="link" className="input" /></div>
      <div className="md:col-span-2">
        <label className="label">Imagem (opcional, 1600×500 recomendado)</label>
        <input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} className="input" />
        <input type="hidden" name="imagem_desktop" value={img} />
        {enviando ? <p className="text-xs">Enviando...</p> : img ? <p className="text-xs text-green-700">Imagem enviada.</p> : null}
      </div>
      <div><label className="label">Início</label><input name="inicio" type="datetime-local" className="input" /></div>
      <div><label className="label">Fim</label><input name="fim" type="datetime-local" className="input" /></div>
      <div><label className="label">Ordem</label><input name="ordem" type="number" defaultValue={0} className="input" /></div>
      <div className="flex items-end gap-3"><button disabled={pend || enviando} className="btn-primario">Criar banner</button></div>
      <div className="md:col-span-4"><Msg estado={estado} /></div>
    </Form>
  );
}

export function FormSecao() {
  const [estado, acao, pend] = useActionState(salvarSecao, null);
  return (
    <Form action={acao} className="flex flex-wrap items-end gap-3">
      <div><label className="label">Título</label><input name="titulo" required className="input w-56" /></div>
      <div>
        <label className="label">Conteúdo</label>
        <select name="regra" className="input w-64">
          <option value="">Manual (eu escolho os produtos)</option>
          <option value="promocao_ativa">Automático: produtos em promoção</option>
          <option value="novidades">Automático: cadastrados recentemente</option>
          <option value="mais_vendidos">Automático: mais vendidos (90 dias)</option>
        </select>
      </div>
      <div><label className="label">Limite</label><input name="limite" type="number" min={1} max={48} defaultValue={12} className="input w-20" /></div>
      <div><label className="label">Ordem</label><input name="ordem" type="number" defaultValue={0} className="input w-20" /></div>
      <button disabled={pend} className="btn-primario">Criar seção</button>
      <Msg estado={estado} />
    </Form>
  );
}

export function FormItemSecao({ secaoId }: { secaoId: number }) {
  const [estado, acao, pend] = useActionState(adicionarItemSecao, null);
  return (
    <Form action={acao} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="secao_id" value={secaoId} />
      <input name="skus" placeholder="SKUs separados por vírgula" className="input w-full sm:w-72" />
      <button disabled={pend} className="btn-claro">Adicionar</button>
      <Msg estado={estado} />
    </Form>
  );
}
