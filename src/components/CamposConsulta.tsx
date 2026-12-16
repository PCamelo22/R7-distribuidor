"use client";
import { useState } from "react";
import { buscarCep, buscarCnpj, preencher, type Empresa, type Endereco } from "@/lib/consultas";

type Status = { tipo: "info" | "ok" | "erro"; texto: string } | null;
const COR = { info: "text-zinc-500", ok: "text-green-700", erro: "text-amber-700" };

export function Aviso({ status }: { status: Status }) {
  return status ? <p className={`mt-1 text-xs ${COR[status.tipo]}`} aria-live="polite">{status.texto}</p> : null;
}

/** Campo de CEP que preenche logradouro, bairro, cidade e UF do mesmo formulário (campos com esses names). */
export function CampoCep({ id, name = "cep", required, defaultValue, onEndereco, onValor, className = "input" }: {
  id?: string; name?: string; required?: boolean; defaultValue?: string; onEndereco?: (e: Endereco) => void; onValor?: (v: string) => void; className?: string;
}) {
  const [status, setStatus] = useState<Status>(null);
  const [ultimo, setUltimo] = useState("");
  const consultar = async (el: HTMLInputElement) => {
    const cep = el.value.replace(/\D/g, "");
    if (cep.length !== 8 || cep === ultimo) return;
    setUltimo(cep);
    setStatus({ tipo: "info", texto: "Buscando endereço..." });
    const r = await buscarCep(cep);
    if (r === null) return setStatus({ tipo: "erro", texto: "CEP não encontrado. Confira ou preencha o endereço à mão." });
    if (r === undefined) return setStatus({ tipo: "erro", texto: "Não deu para buscar o CEP agora. Preencha o endereço à mão." });
    el.value = `${cep.slice(0, 5)}-${cep.slice(5)}`;
    preencher(el.form, { logradouro: r.logradouro, bairro: r.bairro, cidade: r.cidade, uf: r.uf }, true);
    onEndereco?.(r);
    setStatus({ tipo: "ok", texto: `${r.cidade}/${r.uf}${r.logradouro ? "" : " (CEP geral: digite a rua)"}` });
    (el.form?.elements.namedItem(r.logradouro ? "numero" : "logradouro") as HTMLInputElement | null)?.focus();
  };
  return (
    <>
      <input id={id} name={name} required={required} defaultValue={defaultValue} inputMode="numeric" autoComplete="postal-code" maxLength={9}
        placeholder="00000-000" className={className}
        onChange={(e) => { onValor?.(e.currentTarget.value); if (e.currentTarget.value.replace(/\D/g, "").length === 8) consultar(e.currentTarget); }}
        onBlur={(e) => consultar(e.currentTarget)} />
      <Aviso status={status} />
    </>
  );
}

/** Mostra a razão social e a situação do CNPJ, e devolve os dados para quem quiser preencher outros campos. */
export function useConsultaCnpj() {
  const [status, setStatus] = useState<Status>(null);
  const [ultimo, setUltimo] = useState("");
  const consultar = async (valor: string): Promise<Empresa | null> => {
    const cnpj = valor.replace(/\D/g, "");
    if (cnpj.length !== 14) { if (cnpj.length !== 11) setStatus(null); return null; }
    if (cnpj === ultimo) return null;
    setUltimo(cnpj);
    setStatus({ tipo: "info", texto: "Consultando CNPJ..." });
    const r = await buscarCnpj(cnpj);
    if (r === null) { setStatus({ tipo: "erro", texto: "CNPJ não encontrado na Receita. Confira os números." }); return null; }
    if (r === undefined) { setStatus({ tipo: "erro", texto: "Não deu para consultar o CNPJ agora. Pode seguir assim mesmo." }); return null; }
    setStatus(r.ativa
      ? { tipo: "ok", texto: `${r.razaoSocial} · situação ${r.situacao}` }
      : { tipo: "erro", texto: `${r.razaoSocial} · situação ${r.situacao || "desconhecida"} na Receita` });
    return r;
  };
  return { status, consultar };
}
