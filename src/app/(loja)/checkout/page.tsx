import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { CheckoutForm } from "./form";
import { provedorAtual } from "@/lib/payments";

export const metadata = { title: "Checkout" };

export default async function Checkout() {
  const { supabase, user } = await getUser();
  const viaWhatsApp = provedorAtual() === "whatsapp";
  // No modo WhatsApp, quem não tem login (ou não completou o cadastro) compra só com nome e WhatsApp.
  if (!user) {
    if (viaWhatsApp) return <CheckoutForm viaWhatsApp visitante />;
    redirect("/entrar?volta=/checkout");
  }
  const [{ data: cliente }, { data: enderecos }] = await Promise.all([
    supabase.from("clientes").select("id").eq("id", user.id).maybeSingle(),
    supabase.from("enderecos").select("id, logradouro, numero, cidade, uf, principal").eq("cliente_id", user.id).order("principal", { ascending: false }),
  ]);
  if (!cliente || !enderecos?.length) {
    if (viaWhatsApp) return <CheckoutForm viaWhatsApp visitante />;
    return (
      <div className="py-16 text-center">
        <p className="mb-4">Antes de comprar, complete seu cadastro (CPF ou CNPJ) e cadastre um endereço.</p>
        <Link href="/conta" className="btn-primario">Ir para minha conta</Link>
      </div>
    );
  }
  return <CheckoutForm enderecos={enderecos} viaWhatsApp={viaWhatsApp} />;
}
