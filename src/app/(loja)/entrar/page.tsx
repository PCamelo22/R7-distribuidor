import { FormEntrar } from "./form";

export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const { volta } = await searchParams;
  return (
    <div className="mx-auto max-w-sm py-10">
      <FormEntrar volta={typeof volta === "string" ? volta : "/conta"} />
    </div>
  );
}
