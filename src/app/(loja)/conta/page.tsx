import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { FormCliente, FormEndereco } from "./forms";
import { sair } from "../entrar/actions";
import { dataHora, moeda } from "@/lib/format";
import { STATUS_PEDIDO, type StatusPedido } from "@/lib/types";

export const metadata = { title: "Minha conta" };

export default async function Conta() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/entrar");
  const [{ data: cliente }, { data: enderecos }, { data: pedidos }] = await Promise.all([
    supabase.from("clientes").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("enderecos").select("*").eq("cliente_id", user.id).order("id"),
    supabase.from("pedidos").select("codigo, status, total, criado_em").eq("cliente_id", user.id).order("criado_em", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Minha conta</h1>
        <form action={sair}><button className="btn-claro">Sair</button></form>
      </div>
      {!cliente ? <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Complete seu cadastro com CPF ou CNPJ para poder comprar.</p> : null}
      <FormCliente cliente={cliente} />

      {cliente ? (
        <section className="card space-y-4 p-5">
          <h2 className="font-bold">Endereços</h2>
          <ul className="space-y-1 text-sm">
            {enderecos?.map((e) => (
              <li key={e.id}>{e.logradouro}, {e.numero} {e.complemento ?? ""} · {e.bairro} · {e.cidade}/{e.uf} · CEP {String(e.cep).replace(/^(\d{5})(\d{3})$/, "$1-$2")}{e.principal ? " (principal)" : ""}</li>
            ))}
          </ul>
          <FormEndereco />
        </section>
      ) : null}

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Meus pedidos</h2>
        {pedidos?.length ? (
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Pedido</th><th>Data</th><th>Status</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.codigo}>
                  <td><Link href={`/pedido/${p.codigo}`} className="underline">{p.codigo}</Link></td>
                  <td>{dataHora(p.criado_em)}</td>
                  <td>{STATUS_PEDIDO[p.status as StatusPedido]}</td>
                  <td className="text-right">{moeda(p.total)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <p className="text-sm text-zinc-500">Nenhum pedido ainda.</p>}
      </section>
    </div>
  );
}
