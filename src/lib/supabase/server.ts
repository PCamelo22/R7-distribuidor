import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Cliente com a sessão do usuário (respeita RLS). Usar em Server Components e Server Actions. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component não pode gravar cookie; o proxy renova a sessão.
          }
        },
      },
    },
  );
}

/** Usuário logado (ou null). */
export async function getUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

/** Garante que o usuário logado é admin; senão lança erro. Usar em TODA Server Action do admin. */
export async function requireAdmin() {
  const { supabase, user } = await getUser();
  if (!user) throw new Error("Não autenticado");
  const { data } = await supabase.rpc("is_admin");
  if (!data) throw new Error("Sem permissão de administrador");
  return { supabase, user };
}
