import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { connection } from "next/server";
import { CartProvider } from "@/components/cart";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "R7 Distribuidor", template: "%s | R7 Distribuidor" },
  description: "Eletrônicos no varejo e no atacado: celulares, fones, cabos, carregadores e mais.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // A CSP usa um nonce novo por request: nenhuma página pode ser HTML estático pré-gerado.
  await connection();
  return (
    <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
