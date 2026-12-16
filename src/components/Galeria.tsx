"use client";
import { useState } from "react";

type Item = { id: number; tipo: "imagem" | "video"; src: string; externo: boolean; alt: string };

export function Galeria({ itens }: { itens: Item[] }) {
  const [atual, setAtual] = useState(0);
  if (!itens.length) {
    return <div className="flex aspect-square items-center justify-center rounded-2xl bg-r7-cinza text-6xl font-black text-zinc-300">R7</div>;
  }
  const it = itens[atual];
  return (
    <div className="space-y-3">
      <div className="aspect-square overflow-hidden rounded-2xl bg-r7-cinza">
        {it.tipo === "imagem" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={it.src} alt={it.alt} className="h-full w-full object-contain p-6" />
        ) : it.externo ? (
          <iframe src={it.src} title={it.alt} className="h-full w-full" allow="autoplay; encrypted-media" allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <video src={it.src} controls className="h-full w-full object-contain" />
        )}
      </div>
      {itens.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto">
          {itens.map((m, i) => (
            <button key={m.id} onClick={() => setAtual(i)}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-r7-cinza ${i === atual ? "border-r7-amarelo" : "border-transparent"}`}>
              {m.tipo === "imagem" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.src} alt="" className="h-full w-full object-contain" />
              ) : (
                <span className="text-xs font-bold">▶ Vídeo</span>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
