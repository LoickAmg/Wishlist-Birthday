/** Petits éléments d'interface partagés par l'administration. */

export const inputCls =
  "cut cut-sm w-full bg-abysse px-4 py-3 text-os outline-none ring-1 ring-inset ring-ligne placeholder:text-givre/35 focus-visible:ring-azur";

export const labelCls = "flex flex-col gap-1.5 text-sm text-givre/80";

export const primaryBtn =
  "cut cut-sm inline-flex items-center justify-center gap-2 bg-cobalt px-5 py-3 font-display text-lg font-extrabold uppercase tracking-wider text-os transition-[transform,background-color] duration-150 hover:bg-azur hover:text-abysse active:scale-[0.97] disabled:cursor-wait disabled:opacity-50";

export const ghostBtn =
  "cut cut-sm inline-flex items-center justify-center gap-2 px-4 py-2.5 font-semibold text-givre ring-1 ring-inset ring-ligne transition-[transform,color] duration-150 hover:text-os active:scale-[0.97] disabled:opacity-50";

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}
