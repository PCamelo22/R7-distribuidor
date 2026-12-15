import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { FormPromocao } from "@/components/admin/forms";
import { dataHora } from "@/lib/format";

export const metadata = { title: "Promoções" };

function situacao(p: { ativo: boolean; inicio: string; fim: string }) {
  const agora = Date.now();
  return !p.ativo ? "Desligada" : agora < +new Date(p.inicio) ? "Agendada" : agora >= +new Date(p.fim) ? "Encerrada" : "No ar";
}

export default async function Promocoes() {
  const supabase = await createClient();
  const { data } = await supabase.from("promocoes").select("*, promocao_itens(count)").order("inicio", { ascending: false });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Promoções</h1>
      <FormPromocao />
      <div className="card overflow-hidden">
        <table className="tabela">
          <thead><tr><th>Promoção</th><th>Início</th><th>Fim</th><th>Produtos</th><th>Situação</th></tr></thead>
          <tbody>
            {data?.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/admin/promocoes/${p.id}`} className="font-medium underline">{p.nome}</Link></td>
                <td>{dataHora(p.inicio)}</td><td>{dataHora(p.fim)}</td>
                <td>{(p.promocao_itens as unknown as { count: number }[])[0]?.count ?? 0}</td>
                <td>{situacao(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
