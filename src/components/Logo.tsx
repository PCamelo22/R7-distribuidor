import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/logo-r7.png";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="shrink-0" aria-label="R7 Distribuidor">
      <Image src={logo} alt="" width={80} height={80} loading="eager" className="size-16 md:size-20" />
    </Link>
  );
}
