import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { Logo } from "@/components/Logo";

export const metadata = { title: { default: "Painel", template: "%s | Painel R7" } };

const MENU = [
  { href: "/admin", nome: "Resumo" },
  { href: "/admin/produtos", nome: "Produtos" },
  { href: "/admin/promocoes", nome: "Promoções" },
  { href: "/admin/home", nome: "Página inicial" },
  { href: "/admin/pedidos", nome: "Pedidos" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/entrar?volta=/admin");
  const { data: admin } = await supabase.from("admins").select("papel").eq("user_id", user.id).maybeSingle();
  if (!admin) {
    return <div className="p-10 text-center">Seu usuário não tem acesso ao painel. <Link className="underline" href="/">Voltar à loja</Link></div>;
  }
  return (
    <div className="flex min-h-screen flex-col bg-r7-cinza md:flex-row">
      <aside className="shrink-0 border-b border-zinc-200 bg-white p-4 md:w-56 md:border-b-0 md:border-r">
        <Logo href="/admin" />
        <nav className="mt-3 flex gap-1 overflow-x-auto text-sm md:mt-8 md:flex-col">
          {MENU.map((m) => <Link key={m.href} href={m.href} className="whitespace-nowrap rounded-lg px-3 py-2 hover:bg-r7-cinza">{m.nome}</Link>)}
          <Link href="/" className="whitespace-nowrap rounded-lg px-3 py-2 text-zinc-500 hover:bg-r7-cinza md:mt-6">← Ver loja</Link>
        </nav>
        <p className="mt-8 hidden text-xs text-zinc-400 md:block">{user.email}<br />Perfil: {admin.papel}</p>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
