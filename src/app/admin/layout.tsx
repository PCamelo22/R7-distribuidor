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
    <div className="flex min-h-screen bg-r7-cinza">
      <aside className="w-56 shrink-0 border-r border-zinc-200 bg-white p-4">
        <Logo href="/admin" />
        <nav className="mt-8 flex flex-col gap-1 text-sm">
          {MENU.map((m) => <Link key={m.href} href={m.href} className="rounded-lg px-3 py-2 hover:bg-r7-cinza">{m.nome}</Link>)}
          <Link href="/" className="mt-6 rounded-lg px-3 py-2 text-zinc-500 hover:bg-r7-cinza">← Ver loja</Link>
        </nav>
        <p className="mt-8 text-xs text-zinc-400">{user.email}<br />Perfil: {admin.papel}</p>
      </aside>
      <main className="flex-1 overflow-x-auto p-6">{children}</main>
    </div>
  );
}
