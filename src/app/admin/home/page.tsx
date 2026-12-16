import { createClient } from "@/lib/supabase/server";
import { FormBanner, FormItemSecao, FormSecao } from "@/components/admin/forms";
import { alternarBanner, atualizarSecao, excluirBanner, excluirSecao, removerItemSecao } from "../actions";
import { dataHora, midiaUrl } from "@/lib/format";

export const metadata = { title: "Página inicial" };

const REGRA: Record<string, string> = {
  promocao_ativa: "Automático: em promoção", novidades: "Automático: novidades", mais_vendidos: "Automático: mais vendidos",
};

export default async function AdminHomePage() {
  const supabase = await createClient();
  const [{ data: banners }, { data: secoes }] = await Promise.all([
    supabase.from("banners").select("*").order("ordem"),
    supabase.from("home_secoes").select("*, home_secao_itens(ordem, produtos(id, sku, nome))").order("ordem"),
  ]);
  type ItemSecao = { ordem: number; produtos: { id: number; sku: string; nome: string } };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Página inicial</h1>

      <section className="card space-y-4 p-5">
        <h2 className="font-bold">Banners</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {banners?.map((b) => {
            const img = midiaUrl(b.imagem_desktop);
            return (
              <div key={b.id} className={`flex gap-3 rounded-lg border p-3 ${b.ativo ? "" : "opacity-50"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img ? <img src={img} alt="" className="h-16 w-20 shrink-0 rounded object-cover sm:w-32" /> : <div className="h-16 w-20 shrink-0 rounded border-l-4 border-r7-amarelo bg-r7-cinza sm:w-32" />}
                <div className="flex-1 text-sm">
                  <div className="font-semibold">{b.titulo ?? "(só imagem)"}</div>
                  <div className="text-xs text-zinc-500">{b.link ?? "sem link"} · ordem {b.ordem}</div>
                  {b.inicio || b.fim ? <div className="text-xs text-zinc-500">{b.inicio ? dataHora(b.inicio) : "…"} até {b.fim ? dataHora(b.fim) : "…"}</div> : null}
                </div>
                <div className="flex flex-col gap-1 text-xs">
                  <form action={alternarBanner.bind(null, b.id, !b.ativo)}><button className="underline">{b.ativo ? "Desligar" : "Ligar"}</button></form>
                  <form action={excluirBanner.bind(null, b.id)}><button className="text-red-600">Excluir</button></form>
                </div>
              </div>
            );
          })}
        </div>
        <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-semibold">+ Novo banner</summary><div className="mt-3"><FormBanner /></div></details>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-bold">Seções de produtos</h2>
        <p className="text-sm text-zinc-500">Aparecem na home na ordem abaixo. Seções vazias ficam escondidas.</p>
        {secoes?.map((s) => (
          <div key={s.id} className={`space-y-2 rounded-lg border p-4 ${s.ativo ? "" : "opacity-50"}`}>
            <div className="flex flex-wrap items-center gap-3">
              <strong>{s.titulo}</strong>
              <span className="rounded bg-zinc-100 px-2 text-xs">{s.modo === "manual" ? "Manual" : REGRA[s.regra]}</span>
              <span className="text-xs text-zinc-500">até {s.limite} produtos · ordem {s.ordem}</span>
              <div className="ml-auto flex gap-3 text-xs">
                <form action={atualizarSecao.bind(null, s.id, { ordem: s.ordem - 1 })}><button>▲</button></form>
                <form action={atualizarSecao.bind(null, s.id, { ordem: s.ordem + 1 })}><button>▼</button></form>
                <form action={atualizarSecao.bind(null, s.id, { ativo: !s.ativo })}><button className="underline">{s.ativo ? "Desligar" : "Ligar"}</button></form>
                <form action={excluirSecao.bind(null, s.id)}><button className="text-red-600">Excluir</button></form>
              </div>
            </div>
            {s.modo === "manual" ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {[...(s.home_secao_itens as ItemSecao[])].sort((a, b) => a.ordem - b.ordem).map((i) => (
                    <span key={i.produtos.id} className="flex max-w-full items-center gap-2 rounded-full bg-r7-cinza px-3 py-1 text-xs">
                      {i.produtos.sku} · {i.produtos.nome}
                      <form action={removerItemSecao.bind(null, s.id, i.produtos.id)}><button className="text-red-600">×</button></form>
                    </span>
                  ))}
                </div>
                <FormItemSecao secaoId={s.id} />
              </>
            ) : null}
          </div>
        ))}
        <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-semibold">+ Nova seção</summary><div className="mt-3"><FormSecao /></div></details>
      </section>
    </div>
  );
}
