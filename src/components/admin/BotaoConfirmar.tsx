"use client";
/** Botão de formulário que pede confirmação antes de enviar (ações que não dá para desfazer). */
export function BotaoConfirmar({ mensagem, className, children }: { mensagem: string; className?: string; children: React.ReactNode }) {
  return (
    <button className={className} onClick={(e) => { if (!window.confirm(mensagem)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
