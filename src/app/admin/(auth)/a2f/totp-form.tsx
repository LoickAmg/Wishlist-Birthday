"use client";

import { useActionState } from "react";
import { verifyTotp } from "../../auth-actions";
import { FormError, inputCls, primaryBtn } from "@/components/admin/ui";

export function TotpForm() {
  const [state, action, pending] = useActionState(verifyTotp, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input
        name="code"
        inputMode="numeric"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus
        autoComplete="one-time-code"
        aria-label="Code à 6 chiffres"
        className={`${inputCls} tabular text-center font-display text-3xl tracking-[0.5em]`}
      />
      <FormError message={state?.error} />
      <button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? "Vérification…" : "Entrer"}
      </button>
    </form>
  );
}
