"use client";
import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { excluirMidia, ordenarMidias, registrarMidia } from "@/app/admin/actions";
import { midiaUrl } from "@/lib/format";
import type { Midia } from "@/lib/types";

const LIMITE_MB = { imagem: 5, video: 50 };

export function MidiaManager({ produtoId, midias }: { produtoId: number; midias: Midia[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [pend, start] = useTransition();

  async function enviarArquivos(files: FileList | null) {
    if (!files?.length) return;
    const supabase = createClient();
    setMsg("Enviando...");
    for (const f of Array.from(files)) {
      const tipo = f.type.startsWith("video/") ? "video" : "imagem";
      if (f.size > LIMITE_MB[tipo] * 1024 * 1024) { setMsg(`${f.name}: limite de ${LIMITE_MB[tipo]} MB para ${tipo}.`); continue; }
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "bin";
      const path = `produtos/${produtoId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("midias").upload(path, f, { contentType: f.type, cacheControl: "31536000" });
      if (error) { setMsg(`${f.name}: ${error.message}`); continue; }
      const r = await registrarMidia(produtoId, { tipo, storage_path: path, alt: f.name.replace(/\.[^.]+$/, "") });
      if (r.erro) setMsg(r.erro);
    }
    setMsg("Pronto.");
  }

  const mover = (i: number, d: -1 | 1) => {
    const ids = midias.map((m) => m.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    start(() => ordenarMidias(produtoId, ids));
  };

  return (
    <section className="card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Imagens e vídeos</h2>
        <span className="text-xs text-zinc-500">A primeira imagem é a capa do produto.</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {midias.map((m, i) => (
          <div key={m.id} className="space-y-1">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-r7-cinza">
              {m.tipo === "imagem" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={midiaUrl(m.storage_path) ?? m.url_externa ?? ""} alt={m.alt ?? ""} className="h-full w-full object-contain" />
              ) : <span className="p-2 text-center text-xs">▶ Vídeo<br />{m.url_externa ? "link" : "arquivo"}</span>}
            </div>
            <div className="flex justify-between text-xs">
              <button disabled={i === 0 || pend} onClick={() => mover(i, -1)}>◀</button>
              <button disabled={pend} onClick={() => start(() => excluirMidia(produtoId, m.id))} className="text-red-600">excluir</button>
              <button disabled={i === midias.length - 1 || pend} onClick={() => mover(i, 1)}>▶</button>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="label">Enviar arquivos (imagem até 5 MB, vídeo até 50 MB)</label>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
            onChange={(e) => enviarArquivos(e.target.files)} className="input" />
        </div>
        <div>
          <label className="label">Ou link de vídeo (YouTube/Vimeo, recomendado)</label>
          <div className="flex gap-2">
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://youtu.be/..." className="input" />
            <button disabled={!link || pend} className="btn-claro"
              onClick={() => start(async () => { const r = await registrarMidia(produtoId, { tipo: "video", url_externa: link }); setMsg(r.erro ?? r.ok ?? null); if (!r.erro) setLink(""); })}>
              Adicionar
            </button>
          </div>
        </div>
      </div>
      {msg ? <p className="text-sm text-zinc-600">{msg}</p> : null}
    </section>
  );
}
