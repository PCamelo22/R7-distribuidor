"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/server";
import { slugify, videoEmbed } from "@/lib/format";
import { confirmarPagamentoManual } from "@/lib/payments/service";

type Resultado = { erro?: string; ok?: string } | null;
const revalidarLoja = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------- PRODUTOS
const Produto = z.object({
  id: z.coerce.number().int().positive().optional(),
  sku: z.string().trim().min(2).toUpperCase(),
  categoria_id: z.coerce.number().int().positive(),
  marca: z.string().trim().optional(),
  nome: z.string().trim().min(3),
  slug: z.string().trim().optional(),
  descricao: z.string().optional(),
  specs: z.string().optional(),
  qtd_caixa: z.coerce.number().int().positive(),
  estoque: z.coerce.number().int().min(0),
  peso_g: z.string().optional(),
  status: z.enum(["rascunho", "ativo", "inativo"]),
});

export async function salvarProduto(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await requireAdmin();
  const bruto = Object.fromEntries([...form.entries()].filter(([k]) => !k.startsWith("faixa_")));
  if (!bruto.id) delete bruto.id;
  const r = Produto.safeParse(bruto);
  if (!r.success) return { erro: `${r.error.issues[0].path.join(".")}: ${r.error.issues[0].message}` };

  const qtds = form.getAll("faixa_qtd").map(Number);
  const precos = form.getAll("faixa_preco").map((v) => Number(String(v).replace(",", ".")));
  const faixas = qtds.map((q, i) => ({ qtd_min: q, preco: precos[i] })).filter((f) => f.qtd_min > 0 && f.preco > 0);
  if (new Set(faixas.map((f) => f.qtd_min)).size !== faixas.length) return { erro: "Há faixas com a mesma quantidade mínima." };

  const d = r.data;
  const dados = {
    ...d,
    slug: slugify(d.slug || `${d.nome}-${d.sku}`),
    specs: (d.specs ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
  };
  const { data: id, error } = await supabase.rpc("admin_salvar_produto", { p_dados: dados, p_faixas: faixas });
  if (error) return { erro: error.code === "23505" ? "SKU ou URL já usados por outro produto." : error.message };
  revalidarLoja();
  if (!d.id) redirect(`/admin/produtos/${id}?novo=1`);
  return { ok: "Produto salvo." };
}

export async function excluirProduto(id: number) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("produtos").delete().eq("id", id);
  // Produto com pedido não pode ser apagado (histórico); vira inativo.
  if (error?.code === "23503") await supabase.from("produtos").update({ status: "inativo" }).eq("id", id);
  else if (error) throw new Error(error.message);
  revalidarLoja();
  redirect("/admin/produtos");
}

// ---------------------------------------------------------------- MÍDIAS
export async function registrarMidia(produtoId: number, m: { tipo: "imagem" | "video"; storage_path?: string; url_externa?: string; alt?: string }) {
  const { supabase } = await requireAdmin();
  if (m.url_externa && !/^https:\/\//.test(m.url_externa)) return { erro: "O link precisa começar com https://" };
  if (m.tipo === "video" && m.url_externa && !videoEmbed(m.url_externa)) return { erro: "Use um link do YouTube ou do Vimeo." };
  const { data: ult } = await supabase.from("produto_midias").select("ordem").eq("produto_id", produtoId).order("ordem", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.from("produto_midias").insert({ produto_id: produtoId, ...m, ordem: (ult?.ordem ?? -1) + 1 });
  if (error) return { erro: error.message };
  revalidatePath(`/admin/produtos/${produtoId}`);
  revalidarLoja();
  return { ok: "Mídia adicionada." };
}

export async function excluirMidia(produtoId: number, midiaId: number) {
  const { supabase } = await requireAdmin();
  const { data: m } = await supabase.from("produto_midias").delete().eq("id", midiaId).select("storage_path").single();
  if (m?.storage_path) await supabase.storage.from("midias").remove([m.storage_path]);
  revalidatePath(`/admin/produtos/${produtoId}`);
  revalidarLoja();
}

export async function ordenarMidias(produtoId: number, ids: number[]) {
  const { supabase } = await requireAdmin();
  await supabase.rpc("admin_ordenar_midias", { p_produto_id: produtoId, p_ids: ids });
  revalidatePath(`/admin/produtos/${produtoId}`);
  revalidarLoja();
}

// ---------------------------------------------------------------- PROMOÇÕES
const Promocao = z.object({
  id: z.coerce.number().int().positive().optional(),
  nome: z.string().trim().min(3),
  inicio: z.string().min(1),
  fim: z.string().min(1),
  ativo: z.string().optional(),
});

export async function salvarPromocao(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await requireAdmin();
  const bruto = Object.fromEntries(form);
  if (!bruto.id) delete bruto.id;
  const r = Promocao.safeParse(bruto);
  if (!r.success) return { erro: r.error.issues[0].message };
  const { id, ativo, ...resto } = r.data;
  const linha = { ...resto, inicio: new Date(resto.inicio).toISOString(), fim: new Date(resto.fim).toISOString(), ativo: ativo === "on" };
  if (linha.fim <= linha.inicio) return { erro: "O fim precisa ser depois do início." };
  const q = id ? supabase.from("promocoes").update(linha).eq("id", id).select("id").single()
               : supabase.from("promocoes").insert(linha).select("id").single();
  const { data, error } = await q;
  if (error) return { erro: error.message };
  revalidarLoja();
  if (!id) redirect(`/admin/promocoes/${data.id}`);
  return { ok: "Promoção salva." };
}

export async function adicionarItemPromocao(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await requireAdmin();
  const promocaoId = Number(form.get("promocao_id"));
  const sku = String(form.get("sku") ?? "").trim().toUpperCase();
  const tipo = String(form.get("tipo"));
  const valor = Number(String(form.get("valor")).replace(",", "."));
  if (!(valor > 0)) return { erro: "Informe o valor do desconto." };
  if (tipo === "pct" && valor >= 100) return { erro: "Desconto precisa ser menor que 100%." };
  const { data: p } = await supabase.from("produtos").select("id").eq("sku", sku).maybeSingle();
  if (!p) return { erro: `SKU ${sku} não encontrado.` };
  const { error } = await supabase.from("promocao_itens").upsert({
    promocao_id: promocaoId, produto_id: p.id,
    desconto_pct: tipo === "pct" ? valor : null,
    preco_fixo: tipo === "fixo" ? valor : null,
    aplica_atacado: form.get("aplica_atacado") === "on",
  });
  if (error) return { erro: error.message };
  revalidatePath(`/admin/promocoes/${promocaoId}`);
  revalidarLoja();
  return { ok: `${sku} adicionado.` };
}

export async function removerItemPromocao(promocaoId: number, produtoId: number) {
  const { supabase } = await requireAdmin();
  await supabase.from("promocao_itens").delete().eq("promocao_id", promocaoId).eq("produto_id", produtoId);
  revalidatePath(`/admin/promocoes/${promocaoId}`);
  revalidarLoja();
}

export async function excluirPromocao(id: number) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("promocoes").delete().eq("id", id);
  if (error?.code === "23503") await supabase.from("promocoes").update({ ativo: false }).eq("id", id);
  revalidarLoja();
  redirect("/admin/promocoes");
}

// ---------------------------------------------------------------- HOME: BANNERS
export async function salvarBanner(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await requireAdmin();
  const s = (k: string) => (String(form.get(k) ?? "").trim() || null);
  const linha = {
    titulo: s("titulo"), subtitulo: s("subtitulo"), link: s("link"),
    imagem_desktop: s("imagem_desktop"), imagem_mobile: s("imagem_mobile"),
    inicio: s("inicio") ? new Date(s("inicio")!).toISOString() : null,
    fim: s("fim") ? new Date(s("fim")!).toISOString() : null,
    ordem: Number(form.get("ordem") ?? 0),
  };
  if (!linha.titulo && !linha.imagem_desktop) return { erro: "Informe um título ou envie uma imagem." };
  const { error } = await supabase.from("banners").insert(linha);
  if (error) return { erro: error.message };
  revalidatePath("/admin/home");
  revalidarLoja();
  return { ok: "Banner criado." };
}

export async function alternarBanner(id: number, ativo: boolean) {
  const { supabase } = await requireAdmin();
  await supabase.from("banners").update({ ativo }).eq("id", id);
  revalidatePath("/admin/home");
  revalidarLoja();
}

export async function excluirBanner(id: number) {
  const { supabase } = await requireAdmin();
  const { data: b } = await supabase.from("banners").delete().eq("id", id).select("imagem_desktop, imagem_mobile").single();
  const arquivos = [b?.imagem_desktop, b?.imagem_mobile].filter((x): x is string => !!x && !x.startsWith("http"));
  if (arquivos.length) await supabase.storage.from("midias").remove(arquivos);
  revalidatePath("/admin/home");
  revalidarLoja();
}

// ---------------------------------------------------------------- HOME: SEÇÕES
export async function salvarSecao(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await requireAdmin();
  const regra = String(form.get("regra") ?? "");
  const linha = {
    titulo: String(form.get("titulo") ?? "").trim(),
    modo: regra ? "auto" : "manual",
    regra: regra || null,
    limite: Number(form.get("limite") ?? 12),
    ordem: Number(form.get("ordem") ?? 0),
  };
  if (linha.titulo.length < 2) return { erro: "Informe o título da seção." };
  const { error } = await supabase.from("home_secoes").insert(linha);
  if (error) return { erro: error.message };
  revalidatePath("/admin/home");
  revalidarLoja();
  return { ok: "Seção criada." };
}

export async function atualizarSecao(id: number, campos: { ativo?: boolean; ordem?: number }) {
  const { supabase } = await requireAdmin();
  await supabase.from("home_secoes").update(campos).eq("id", id);
  revalidatePath("/admin/home");
  revalidarLoja();
}

export async function excluirSecao(id: number) {
  const { supabase } = await requireAdmin();
  await supabase.from("home_secoes").delete().eq("id", id);
  revalidatePath("/admin/home");
  revalidarLoja();
}

export async function adicionarItemSecao(_: Resultado, form: FormData): Promise<Resultado> {
  const { supabase } = await requireAdmin();
  const secaoId = Number(form.get("secao_id"));
  const skus = String(form.get("skus") ?? "").split(/[\s,;]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
  if (!skus.length) return { erro: "Informe ao menos um SKU." };
  const { data: prods } = await supabase.from("produtos").select("id, sku").in("sku", skus);
  const faltando = skus.filter((s) => !prods?.some((p) => p.sku === s));
  const { count } = await supabase.from("home_secao_itens").select("produto_id", { count: "exact", head: true }).eq("secao_id", secaoId);
  if (prods?.length) {
    await supabase.from("home_secao_itens").upsert(
      prods.map((p, i) => ({ secao_id: secaoId, produto_id: p.id, ordem: (count ?? 0) + i })),
      { onConflict: "secao_id,produto_id", ignoreDuplicates: true },
    );
  }
  revalidatePath("/admin/home");
  revalidarLoja();
  return faltando.length ? { erro: `Não encontrados: ${faltando.join(", ")}` } : { ok: "Produtos adicionados." };
}

export async function removerItemSecao(secaoId: number, produtoId: number) {
  const { supabase } = await requireAdmin();
  await supabase.from("home_secao_itens").delete().eq("secao_id", secaoId).eq("produto_id", produtoId);
  revalidatePath("/admin/home");
  revalidarLoja();
}

// ---------------------------------------------------------------- PEDIDOS
const FLUXO: Record<string, string[]> = {
  pago: ["separando"],
  separando: ["enviado"],
  enviado: ["entregue"],
};

export async function avancarPedido(id: number, novo: string) {
  const { supabase } = await requireAdmin();
  const { data: p } = await supabase.from("pedidos").select("status").eq("id", id).single();
  if (!p || !FLUXO[p.status]?.includes(novo)) throw new Error("Mudança de status não permitida");
  await supabase.from("pedidos").update({ status: novo }).eq("id", id);
  revalidatePath("/admin/pedidos");
}

/** Pagamento combinado fora do sistema (WhatsApp): o admin confirma e o pedido vira "pago". */
export async function confirmarPagamento(id: number) {
  await requireAdmin();
  let erro = "";
  try {
    await confirmarPagamentoManual(id);
  } catch (e) {
    // ex.: pedido sem cadastro e o estoque acabou antes da confirmação
    erro = e instanceof Error ? e.message : String(e);
  }
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin");
  if (erro) redirect(`/admin/pedidos?erro=${encodeURIComponent(erro)}`);
}

export async function cancelarPedido(id: number) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("cancelar_pedido", { p_pedido_id: id, p_status: "cancelado" });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/pedidos");
  revalidarLoja();
}
