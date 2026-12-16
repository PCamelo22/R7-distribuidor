"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Estado = { erro?: string; ok?: string } | null;

const destino = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "/conta");
  // só caminho interno: "//site" e "/\\site" o navegador trata como outro domínio
  return /^\/(?![\/\\])/.test(s) && !/[\\\r\n]/.test(s) ? s : "/conta";
};

export async function entrar(_: Estado, form: FormData): Promise<Estado> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email")),
    password: String(form.get("senha")),
  });
  if (error) return { erro: "E-mail ou senha inválidos." };
  redirect(destino(form.get("volta")));
}

export async function cadastrar(_: Estado, form: FormData): Promise<Estado> {
  const senha = String(form.get("senha"));
  if (senha.length < 8 || senha.length > 72) return { erro: "A senha precisa ter de 8 a 72 caracteres." };
  if (!/[A-Za-z]/.test(senha) || !/[0-9]/.test(senha)) return { erro: "A senha precisa ter letras e números." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email: String(form.get("email")), password: senha });
  if (error) return { erro: error.message };
  if (!data.session) return { ok: "Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre." };
  redirect("/conta");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
