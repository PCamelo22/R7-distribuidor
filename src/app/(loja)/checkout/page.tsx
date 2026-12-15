import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { CheckoutForm } from "./form";
import { provedorAtual } from "@/lib/payments";

export const metadata = { title: "Checkout" };

export default async function Checkout() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/entrar?volta=/checkout");
  const [{ data: cliente }, { data: enderecos }] = await Promise.all([
    supabase.from("clientes").select("id").eq("id", user.id).maybeSingle(),
    supabase.from("enderecos").select("id, logradouro, numero, cidade, uf, principal").eq("cliente_id", user.id).order("principal", { ascending: false }),
  ]);
  if (!cliente || !enderecos?.length) {
    return (
      <div className="py-16 text-center">
        <p className="mb-4">Antes de comprar, complete seu cadastro (CPF ou CNPJ) e cadastre um endereço.</p>
        <Link href="/conta" className="btn-primario">Ir para minha conta</Link>
      </div>
    );
  }
  return <CheckoutForm enderecos={enderecos} viaWhatsApp={provedorAtual() === "whatsapp"} />;
}
