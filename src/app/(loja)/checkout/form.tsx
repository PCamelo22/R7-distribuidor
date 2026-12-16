"use client";
import { useRef, useState, useTransition } from "react";
import { Captcha, type CaptchaRef } from "@/components/Captcha";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart";
import { faixaPara } from "@/lib/pricing";
import { moeda } from "@/lib/format";
import { finalizarCompra, finalizarCompraVisitante } from "./actions";
import { Aviso, CampoCep, useConsultaCnpj } from "@/components/CamposConsulta";

type End = { id: number; logradouro: string; numero: string; cidade: string; uf: string; principal: boolean };
const METODOS = [
  { id: "pix", nome: "Pix", desc: "Aprovação na hora" },
  { id: "boleto", nome: "Boleto", desc: "Compensa em até 3 dias úteis" },
  { id: "cartao", nome: "Cartão de crédito", desc: "Em até 12x" },
] as const;

export function CheckoutForm({ enderecos = [], viaWhatsApp = false, visitante = false }: { enderecos?: End[]; viaWhatsApp?: boolean; visitante?: boolean }) {
  const { itens, totalEstimado, limpar } = useCart();
  const [endereco, setEndereco] = useState(enderecos[0]?.id ?? 0);
  const [contato, setContato] = useState({ nome: "", whatsapp: "", documento: "" });
  const [entrega, setEntrega] = useState(false);
  const [end, setEnd] = useState({ cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" });
  const cnpj = useConsultaCnpj();
  const [metodo, setMetodo] = useState<(typeof METODOS)[number]["id"]>("pix");
  const [parcelas, setParcelas] = useState(1);
  const [erro, setErro] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const captchaRef = useRef<CaptchaRef>(null);
  const [pendente, start] = useTransition();
  const router = useRouter();

  if (!itens.length) return <p className="py-16 text-center">Seu carrinho está vazio.</p>;

  const enviar = () => start(async () => {
    setErro(null);
    const lista = itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade }));
    if (visitante) {
      const v = await finalizarCompraVisitante({ itens: lista, ...contato, metodo, captcha, endereco: entrega ? end : undefined });
      // o token do captcha vale uma vez só: depois de qualquer resposta, pede outro
      captchaRef.current?.reset();
      if ("erro" in v && v.erro) return setErro(v.erro);
      limpar();
      return router.push(v.url!);
    }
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
        {visitante ? (
          <section className="card space-y-3 p-5">
            <div>
              <h2 className="font-bold">Seus dados</h2>
              <p className="text-sm text-zinc-500">Não precisa de cadastro. A R7 fala com você pelo WhatsApp para combinar pagamento e entrega.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="c-nome">Nome</label>
                <input id="c-nome" name="nome" className="input" autoComplete="name" required maxLength={80}
                  value={contato.nome} onChange={(e) => setContato({ ...contato, nome: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="c-wa">WhatsApp (com DDD)</label>
                <input id="c-wa" name="whatsapp" className="input" type="tel" inputMode="tel" autoComplete="tel" required placeholder="(61) 99999-9999"
                  value={contato.whatsapp} onChange={(e) => setContato({ ...contato, whatsapp: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="c-doc">CPF ou CNPJ <span className="font-normal text-zinc-400">(opcional)</span></label>
                <input id="c-doc" name="documento" className="input" inputMode="numeric"
                  value={contato.documento} onChange={(e) => setContato({ ...contato, documento: e.target.value })}
                  onBlur={async (e) => {
                    const r = await cnpj.consultar(e.target.value);
                    if (r) setContato((c) => ({ ...c, nome: c.nome.trim() ? c.nome : r.razaoSocial }));
                  }} />
                <Aviso status={cnpj.status} />
              </div>
            </div>
            <fieldset className="space-y-2 border-t pt-3">
              <legend className="label">Como quer receber?</legend>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="receber" checked={!entrega} onChange={() => setEntrega(false)} /> Retirar ou combinar pelo WhatsApp
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" name="receber" checked={entrega} onChange={() => setEntrega(true)} /> Entrega no meu endereço
              </label>
            </fieldset>
            {entrega ? (
              <div className="grid gap-3 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="e-cep">CEP</label>
                  <CampoCep id="e-cep" required onValor={(v) => setEnd((e) => ({ ...e, cep: v }))} onEndereco={(r) => { setEnd((e) => ({ ...e, ...r })); setTimeout(() => document.getElementById(r.logradouro ? "e-num" : "e-log")?.focus(), 0); }} />
                </div>
                <div className="sm:col-span-4"><label className="label" htmlFor="e-log">Rua</label>
                  <input id="e-log" name="logradouro" className="input" required value={end.logradouro} onChange={(e) => setEnd({ ...end, logradouro: e.target.value })} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="e-num">Número</label>
                  <input id="e-num" name="numero" className="input" required value={end.numero} onChange={(e) => setEnd({ ...end, numero: e.target.value })} /></div>
                <div className="sm:col-span-4"><label className="label" htmlFor="e-comp">Complemento</label>
                  <input id="e-comp" name="complemento" className="input" value={end.complemento} onChange={(e) => setEnd({ ...end, complemento: e.target.value })} /></div>
                <div className="sm:col-span-3"><label className="label" htmlFor="e-bai">Bairro</label>
                  <input id="e-bai" name="bairro" className="input" required value={end.bairro} onChange={(e) => setEnd({ ...end, bairro: e.target.value })} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="e-cid">Cidade</label>
                  <input id="e-cid" name="cidade" className="input" required value={end.cidade} onChange={(e) => setEnd({ ...end, cidade: e.target.value })} /></div>
                <div className="sm:col-span-1"><label className="label" htmlFor="e-uf">UF</label>
                  <input id="e-uf" name="uf" className="input" required maxLength={2} value={end.uf} onChange={(e) => setEnd({ ...end, uf: e.target.value.toUpperCase() })} /></div>
                <p className="text-xs text-zinc-500 sm:col-span-6">O valor e o prazo da entrega são combinados com a R7 na conversa.</p>
              </div>
            ) : null}
            <p className="text-xs text-zinc-500">Já tem conta? <a href="/entrar?volta=/checkout" className="underline">Entre</a> para ver seus pedidos depois.</p>
          </section>
        ) : null}
        {visitante ? null : <section className="card space-y-2 p-5">
          <h2 className="font-bold">Entrega</h2>
          {enderecos.map((e) => (
            <label key={e.id} className="flex items-center gap-2 text-sm">
              <input type="radio" checked={endereco === e.id} onChange={() => setEndereco(e.id)} />
              {e.logradouro}, {e.numero} · {e.cidade}/{e.uf}
            </label>
          ))}
        </section>}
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
        {visitante ? <Captcha ref={captchaRef} onToken={setCaptcha} /> : null}
        {erro ? <p className="text-sm text-red-600">{erro}</p> : null}
        <button onClick={enviar} disabled={pendente} className="btn-amarelo w-full">{pendente ? "Processando..." : viaWhatsApp ? "Fechar pedido e enviar no WhatsApp" : "Confirmar pedido"}</button>
      </aside>
    </div>
  );
}
