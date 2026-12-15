"use client";
import Link from "next/link";
import { useCart } from "./cart";

export function CartBadge() {
  const { totalItens } = useCart();
  return (
    <Link href="/carrinho" className="relative">
      Carrinho
      {totalItens > 0 && (
        <span className="absolute -right-4 -top-2 rounded-full bg-r7-amarelo px-1.5 text-[10px] font-bold text-r7-preto">
          {totalItens}
        </span>
      )}
    </Link>
  );
}
