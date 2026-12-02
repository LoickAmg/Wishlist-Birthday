"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value.replace(/\s/g, ""));
          setDone(true);
          window.setTimeout(() => setDone(false), 1800);
        } catch {
          /* presse-papiers refusé : le numéro reste lisible et sélectionnable */
        }
      }}
      className="cut cut-sm inline-flex items-center gap-2 bg-cobalt px-4 py-2.5 font-display text-base font-bold uppercase tracking-wider text-os transition-[transform,background-color] duration-150 hover:bg-azur hover:text-abysse active:scale-[0.97]"
      aria-label={`Copier le numéro ${label}`}
    >
      <Icon name={done ? "check" : "copy"} size={18} />
      <span aria-live="polite">{done ? "Copié" : "Copier"}</span>
    </button>
  );
}
