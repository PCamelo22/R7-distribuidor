"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart";
import { faixaPara } from "@/lib/pricing";
import { moeda } from "@/lib/format";
import { finalizarCompra } from "./actions";

type End = { id: number; logradouro: string; numero: string; cidade: string; uf: string; principal: boolean };
const METODOS = [
  { id: "pix", nome: "Pix", desc: "Aprovação na hora" },
  { id: "boleto", nome: "Boleto", desc: "Compensa em até 3 dias úteis" },
  { id: "cartao", nome: "Cartão de crédito", desc: "Em até 12x" },
] as const;

export function CheckoutForm({ enderecos, viaWhatsApp = false }: { enderecos: End[]; viaWhatsApp?: boolean }) {
  const { itens, totalEstimado, limpar } = useCart();
  const [endereco, setEndereco] = useState(enderecos[0].id);
  const [metodo, setMetodo] = useState<(typeof METODOS)[number]["id"]>("pix");
  const [parcelas, setParcelas] = useState(1);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const router = useRouter();

  if (!itens.length) return <p className="py-16 text-center">Seu carrinho está vazio.</p>;

  const enviar = () => start(async () => {
    setErro(null);
    const r = await finalizarCompra({
      itens: itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade })),
      endereco_id: endereco, metodo, parcelas,
    });
    if ("erro" in r && r.erro) return setErro(r.erro);
    limpar();
    router.push(`/pedido/${r.codigo}`);
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <section className="card space-y-2 p-5">
          <h2 className="font-bold">Entrega</h2>
          {enderecos.map((e) => (
            <label key={e.id} className="flex items-center gap-2 text-sm">
              <input type="radio" checked={endereco === e.id} onChange={() => setEndereco(e.id)} />
              {e.logradouro}, {e.numero} · {e.cidade}/{e.uf}
            </label>
          ))}
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="font-bold">{viaWhatsApp ? "Como prefere pagar?" : "Pagamento"}</h2>
          {viaWhatsApp ? <p className="text-sm text-zinc-500">O pagamento é combinado com a R7 pelo WhatsApp depois que você enviar o pedido.</p> : null}
          <div className="grid gap-3 sm:grid-cols-3">
            {METODOS.map((m) => (
              <button key={m.id} type="button" onClick={() => setMetodo(m.id)}
                className={`rounded-lg border-2 p-3 text-left ${metodo === m.id ? "border-r7-preto bg-r7-amarelo/20" : "border-zinc-200"}`}>
                <div className="font-semibold">{m.nome}</div><div className="text-xs text-zinc-500">{m.desc}</div>
              </button>
            ))}
          </div>
          {metodo === "cartao" && !viaWhatsApp ? (
            <div>
              <label className="label">Parcelas</label>
              <select value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))} className="input w-40">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}x</option>)}
              </select>
              <p className="mt-2 text-xs text-zinc-500">
                Ambiente de teste: os dados do cartão serão coletados pelo componente seguro do gateway escolhido.
              </p>
            </div>
          ) : null}
        </section>
      </div>
      <aside className="card h-fit space-y-3 p-5">
        <h2 className="font-bold">Resumo</h2>
        {itens.map((i) => {
          const f = faixaPara(i.faixas, i.quantidade);
          return <div key={i.produto_id} className="flex justify-between gap-2 text-sm"><span className="line-clamp-1">{i.quantidade}× {i.nome}</span><span>{moeda((f?.preco_final ?? 0) * i.quantidade)}</span></div>;
        })}
        <div className="flex justify-between border-t pt-3 font-bold"><span>Total</span><span>{moeda(totalEstimado)}</span></div>
        {erro ? <p className="text-sm text-red-600">{erro}</p> : null}
        <button onClick={enviar} disabled={pendente} className="btn-amarelo w-full">{pendente ? "Processando..." : viaWhatsApp ? "Fechar pedido e enviar no WhatsApp" : "Confirmar pedido"}</button>
      </aside>
    </div>
  );
}
