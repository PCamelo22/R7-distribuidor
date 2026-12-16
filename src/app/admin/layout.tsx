import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { MenuLateral } from "@/components/admin/MenuLateral";
import { COOKIE_MENU } from "@/lib/menu";

export const metadata = { title: { default: "Painel", template: "%s | Painel R7" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/entrar?volta=/admin");
  const { data: admin } = await supabase.from("admins").select("papel").eq("user_id", user.id).maybeSingle();
  if (!admin) {
    return <div className="p-10 text-center">Seu usuário não tem acesso ao painel. <Link className="underline" href="/">Voltar à loja</Link></div>;
  }
  const menu = (await cookies()).get(COOKIE_MENU)?.value;
  return (
    <div className="flex min-h-screen flex-col bg-r7-cinza md:flex-row">
      <MenuLateral inicialAberto={menu !== "fechado"} email={user.email ?? ""} papel={admin.papel} />
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
