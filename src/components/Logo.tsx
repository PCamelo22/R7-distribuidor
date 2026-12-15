import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex flex-col leading-none" aria-label="R7 Distribuidor">
      <span className="text-3xl font-black tracking-tight">
        <span className="text-r7-preto">R</span>
        <span className="text-r7-amarelo [-webkit-text-stroke:1.5px_#111]">7</span>
      </span>
      <span className="bg-gradient-to-r from-zinc-400 via-zinc-200 to-zinc-500 bg-clip-text text-[10px] font-bold tracking-[0.3em] text-transparent">
        DISTRIBUIDOR
      </span>
    </Link>
  );
}
