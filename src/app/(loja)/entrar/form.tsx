"use client";
import { Form } from "@/components/Form";
import { useActionState, useState } from "react";
import { cadastrar, entrar } from "./actions";

export function FormEntrar({ volta }: { volta: string }) {
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [estado, acao, pendente] = useActionState(modo === "entrar" ? entrar : cadastrar, null);
  return (
    <Form action={acao} className="card space-y-4 p-6">
      <h1 className="text-xl font-bold">{modo === "entrar" ? "Entrar" : "Criar conta"}</h1>
      <input type="hidden" name="volta" value={volta} />
      <div><label className="label">E-mail</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Senha</label><input name="senha" type="password" required minLength={modo === "cadastrar" ? 8 : undefined} className="input" /></div>
      {estado?.erro ? <p className="text-sm text-red-600">{estado.erro}</p> : null}
      {estado?.ok ? <p className="text-sm text-green-700">{estado.ok}</p> : null}
      <button disabled={pendente} className="btn-primario w-full">{modo === "entrar" ? "Entrar" : "Criar conta"}</button>
      <button type="button" onClick={() => setModo(modo === "entrar" ? "cadastrar" : "entrar")} className="w-full text-center text-sm underline">
        {modo === "entrar" ? "Não tem conta? Cadastre-se" : "Já tenho conta"}
      </button>
    </Form>
  );
}
