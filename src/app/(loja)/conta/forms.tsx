"use client";
import { Form } from "@/components/Form";
import { useActionState, useState } from "react";
import { adicionarEndereco, salvarCliente } from "./actions";
import { Aviso, CampoCep, useConsultaCnpj } from "@/components/CamposConsulta";
import { preencher } from "@/lib/consultas";

type Cliente = { tipo_pessoa: "PF" | "PJ"; documento: string; nome: string; nome_fantasia: string | null; ie: string | null; telefone: string | null } | null;

function Msg({ estado }: { estado: { erro?: string; ok?: string } | null }) {
  if (!estado) return null;
  return estado.erro ? <p className="text-sm text-red-600">{estado.erro}</p> : <p className="text-sm text-green-700">{estado.ok}</p>;
}

export function FormCliente({ cliente }: { cliente: Cliente }) {
  const [tipo, setTipo] = useState<"PF" | "PJ">(cliente?.tipo_pessoa ?? "PJ");
  const [estado, acao, pend] = useActionState(salvarCliente, null);
  const cnpj = useConsultaCnpj();
  return (
    <Form action={acao} className="card grid gap-3 p-5 sm:grid-cols-2">
      <h2 className="font-bold sm:col-span-2">Dados de cadastro</h2>
      <div className="flex gap-4 sm:col-span-2">
        {(["PJ", "PF"] as const).map((t) => (
          <label key={t} className="flex items-center gap-2 text-sm">
            <input type="radio" name="tipo_pessoa" value={t} checked={tipo === t} onChange={() => setTipo(t)} />
            {t === "PJ" ? "Empresa (CNPJ)" : "Pessoa física (CPF)"}
          </label>
        ))}
      </div>
      <div><label className="label">{tipo === "PJ" ? "CNPJ" : "CPF"}</label><input name="documento" required defaultValue={cliente?.documento} inputMode="numeric" className="input"
        onBlur={async (e) => {
          if (tipo !== "PJ") return;
          const form = e.currentTarget.form;
          const r = await cnpj.consultar(e.currentTarget.value);
          if (r) preencher(form, { nome: r.razaoSocial, nome_fantasia: r.nomeFantasia, telefone: r.telefone });
        }} />
        {tipo === "PJ" ? <Aviso status={cnpj.status} /> : null}</div>
      <div><label className="label">{tipo === "PJ" ? "Razão social" : "Nome completo"}</label><input name="nome" required defaultValue={cliente?.nome} className="input" /></div>
      {tipo === "PJ" ? (
        <>
          <div><label className="label">Nome fantasia</label><input name="nome_fantasia" defaultValue={cliente?.nome_fantasia ?? ""} className="input" /></div>
          <div><label className="label">Inscrição estadual</label><input name="ie" defaultValue={cliente?.ie ?? ""} className="input" /></div>
        </>
      ) : null}
      <div><label className="label">Telefone</label><input name="telefone" defaultValue={cliente?.telefone ?? ""} className="input" /></div>
      <div className="flex items-end gap-3 sm:col-span-2"><button disabled={pend} className="btn-primario">Salvar</button><Msg estado={estado} /></div>
    </Form>
  );
}

export function FormEndereco() {
  const [estado, acao, pend] = useActionState(adicionarEndereco, null);
  return (
    <Form action={acao} className="grid gap-3 sm:grid-cols-6">
      <div className="sm:col-span-2"><label className="label">CEP</label><CampoCep required /></div>
      <div className="sm:col-span-4"><label className="label">Logradouro</label><input name="logradouro" required className="input" /></div>
      <div className="sm:col-span-1"><label className="label">Número</label><input name="numero" required className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Complemento</label><input name="complemento" className="input" /></div>
      <div className="sm:col-span-3"><label className="label">Bairro</label><input name="bairro" required className="input" /></div>
      <div className="sm:col-span-4"><label className="label">Cidade</label><input name="cidade" required className="input" /></div>
      <div className="sm:col-span-2"><label className="label">UF</label><input name="uf" required maxLength={2} className="input" /></div>
      <div className="flex items-end gap-3 sm:col-span-6"><button disabled={pend} className="btn-claro">Adicionar endereço</button><Msg estado={estado} /></div>
    </Form>
  );
}
