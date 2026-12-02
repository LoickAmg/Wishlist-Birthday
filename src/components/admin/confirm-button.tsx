"use client";

import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icons";

/** Bouton de suppression : confirmation obligatoire, désactivé pendant l'envoi. */
export function ConfirmButton({ message, label }: { message: string; label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      className="grid size-9 place-items-center text-givre/60 transition-colors hover:text-danger disabled:opacity-40"
      aria-label={label}
    >
      <Icon name="trash" size={18} />
    </button>
  );
}
