"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { documentoValido, soDigitos } from "@/lib/documento";

type Estado = { erro?: string; ok?: string } | null;

const Cliente = z.object({
  tipo_pessoa: z.enum(["PF", "PJ"]),
  documento: z.string().transform(soDigitos),
  nome: z.string().trim().min(3, "Informe o nome ou a razão social"),
  nome_fantasia: z.string().trim().optional(),
  ie: z.string().trim().optional(),
  telefone: z.string().trim().optional(),
});

export async function salvarCliente(_: Estado, form: FormData): Promise<Estado> {
  const { supabase, user } = await getUser();
  if (!user) return { erro: "Faça login." };
  const r = Cliente.safeParse(Object.fromEntries(form));
  if (!r.success) return { erro: r.error.issues[0].message };
  if (!documentoValido(r.data.tipo_pessoa, r.data.documento)) {
    return { erro: r.data.tipo_pessoa === "PF" ? "CPF inválido." : "CNPJ inválido." };
  }
  const { error } = await supabase.from("clientes").upsert({ id: user.id, email: user.email, ...r.data });
  if (error) return { erro: error.code === "23505" ? "Este documento já está cadastrado." : error.message };
  revalidatePath("/conta");
  return { ok: "Cadastro salvo." };
}

const Endereco = z.object({
  cep: z.string().transform(soDigitos).pipe(z.string().length(8, "CEP inválido")),
  logradouro: z.string().trim().min(2),
  numero: z.string().trim().min(1),
  complemento: z.string().trim().optional(),
  bairro: z.string().trim().min(2),
  cidade: z.string().trim().min(2),
  uf: z.string().trim().toUpperCase().length(2, "UF inválida"),
});

export async function adicionarEndereco(_: Estado, form: FormData): Promise<Estado> {
  const { supabase, user } = await getUser();
  if (!user) return { erro: "Faça login." };
  const r = Endereco.safeParse(Object.fromEntries(form));
  if (!r.success) return { erro: r.error.issues[0].message };
  const { count } = await supabase.from("enderecos").select("id", { count: "exact", head: true }).eq("cliente_id", user.id);
  const { error } = await supabase.from("enderecos").insert({ ...r.data, cliente_id: user.id, principal: !count });
  if (error) return { erro: error.message };
  revalidatePath("/conta");
  revalidatePath("/checkout");
  return { ok: "Endereço adicionado." };
}
