export function Msg({ estado }: { estado: { erro?: string; ok?: string } | null }) {
  if (!estado) return null;
  return estado.erro ? <p className="text-sm text-red-600">{estado.erro}</p> : <p className="text-sm text-green-700">{estado.ok}</p>;
}
