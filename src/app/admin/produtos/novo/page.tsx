import { createClient } from "@/lib/supabase/server";
import { ProdutoForm } from "@/components/admin/ProdutoForm";

export const metadata = { title: "Novo produto" };

export default async function NovoProduto() {
  const supabase = await createClient();
  const { data: categorias } = await supabase.from("categorias").select("id, nome, departamentos(nome)").order("departamento_id").order("ordem");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Novo produto</h1>
      <p className="text-sm text-zinc-500">Depois de salvar, você poderá enviar as imagens e vídeos.</p>
      <ProdutoForm categorias={(categorias ?? []) as never} />
    </div>
  );
}
