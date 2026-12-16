import { Abertura } from "@/components/Abertura";
import { Header } from "@/components/Header";

export default function LojaLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Abertura />
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      <footer className="mt-16 border-t border-zinc-200 py-8 text-center text-xs text-zinc-500">
        R7 Distribuidor. Varejo e atacado de eletrônicos.
      </footer>
    </>
  );
}
