"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";

import { COOKIE_MENU } from "@/lib/menu";

const ICONES: Record<string, string> = {
  resumo: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  produtos: "M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10",
  promocoes: "M20 12l-8 8-9-9V3h8l9 9zM7.5 7.5h.01",
  home: "M3 4h18v6H3zM3 14h8v6H3zM15 14h6v6h-6z",
  pedidos: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  loja: "M15 18l-6-6 6-6",
};

const MENU = [
  { href: "/admin", nome: "Resumo", icone: "resumo" },
  { href: "/admin/produtos", nome: "Produtos", icone: "produtos" },
  { href: "/admin/promocoes", nome: "Promoções", icone: "promocoes" },
  { href: "/admin/home", nome: "Página inicial", icone: "home" },
  { href: "/admin/pedidos", nome: "Pedidos", icone: "pedidos" },
];

function Icone({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={d} />
    </svg>
  );
}

/** Menu do painel que recolhe e abre. A escolha fica salva num cookie (o servidor já desenha certo, sem piscar). */
export function MenuLateral({ inicialAberto, email, papel }: { inicialAberto: boolean; email: string; papel: string }) {
  const [aberto, setAberto] = useState(inicialAberto);
  const path = usePathname();
  const alternar = () => {
    const novo = !aberto;
    setAberto(novo);
    document.cookie = `${COOKIE_MENU}=${novo ? "aberto" : "fechado"}; path=/; max-age=31536000; samesite=lax`;
  };
  const ativo = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  const item = "flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 hover:bg-r7-cinza";

  return (
    <aside className={`shrink-0 border-b border-zinc-200 bg-white p-4 transition-[width] duration-200 md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r ${aberto ? "md:w-56" : "md:w-[4.5rem] md:px-2"}`}>
      <div className={`flex items-center justify-between gap-2 ${aberto ? "" : "md:flex-col"}`}>
        <div className={aberto ? "" : "md:hidden"}><Logo href="/admin" /></div>
        <button type="button" onClick={alternar} aria-expanded={aberto} aria-controls="menu-painel"
          title={aberto ? "Recolher menu" : "Abrir menu"}
          className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-lg leading-none hover:border-r7-preto hover:bg-r7-amarelo/30">
          <span aria-hidden="true">{aberto ? "«" : "☰"}</span>
          <span className="sr-only">{aberto ? "Recolher menu" : "Abrir menu"}</span>
        </button>
      </div>
      <nav id="menu-painel" className={`mt-3 gap-1 text-sm md:mt-8 md:flex md:flex-col ${aberto ? "flex overflow-x-auto" : "hidden"}`}>
        {MENU.map((m) => (
          <Link key={m.href} href={m.href} title={m.nome} aria-current={ativo(m.href) ? "page" : undefined}
            className={`${item} ${ativo(m.href) ? "bg-r7-amarelo/30 font-semibold" : ""} ${aberto ? "" : "md:justify-center md:px-0"}`}>
            <span className="hidden md:inline"><Icone d={ICONES[m.icone]} /></span>
            <span className={aberto ? "" : "md:sr-only"}>{m.nome}</span>
          </Link>
        ))}
        <Link href="/" title="Ver loja" className={`${item} text-zinc-500 md:mt-6 ${aberto ? "" : "md:justify-center md:px-0"}`}>
          <span className="hidden md:inline"><Icone d={ICONES.loja} /></span>
          <span className={aberto ? "" : "md:sr-only"}>Ver loja</span>
        </Link>
      </nav>
      {aberto ? <p className="mt-8 hidden text-xs text-zinc-400 md:block">{email}<br />Perfil: {papel}</p> : null}
    </aside>
  );
}
