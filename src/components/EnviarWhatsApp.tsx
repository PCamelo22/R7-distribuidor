"use client";
import { useEffect, useState } from "react";

/** Botão que, antes de abrir o WhatsApp, mostra um aviso sobre a reserva do pedido. */
export function EnviarWhatsApp({ href, codigo, reservadoAte, horas, reservaEstoque = true }: { href: string; codigo: string; reservadoAte: string; horas: number; reservaEstoque?: boolean }) {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto]);

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="btn w-full bg-green-600 text-white hover:bg-green-700 sm:w-auto">
        Enviar pedido no WhatsApp
      </button>
      {aberto ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => setAberto(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="aviso-titulo"
            className="w-full max-w-md space-y-4 rounded-2xl border-t-8 border-r7-amarelo bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}>
            <h2 id="aviso-titulo" className="text-lg font-bold">Atenção antes de enviar</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm text-zinc-700">
              {reservaEstoque ? (
                <li>O pedido <strong>{codigo}</strong> fica reservado por <strong>{horas} horas</strong>, até <strong>{reservadoAte}</strong>. Depois disso, ele é cancelado e os produtos voltam para o estoque.</li>
              ) : (
                <li>O pedido <strong>{codigo}</strong> fica aberto por <strong>{horas} horas</strong>, até <strong>{reservadoAte}</strong>. Os produtos <strong>não ficam reservados</strong>: a R7 confirma a disponibilidade na conversa.</li>
              )}
              <li>O pedido só é <strong>confirmado</strong> depois que você enviar a mensagem e a R7 confirmar o pagamento pelo WhatsApp.</li>
              <li>Não altere os itens nem os valores da mensagem.</li>
            </ul>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setAberto(false)} className="btn-claro">Voltar</button>
              <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => setAberto(false)}
                className="btn bg-green-600 text-white hover:bg-green-700">
                Enviar pelo WhatsApp
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
