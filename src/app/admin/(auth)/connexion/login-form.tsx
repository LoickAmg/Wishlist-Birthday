"use client";

import { useActionState } from "react";
import { login } from "../../auth-actions";
import { FormError, inputCls, labelCls, primaryBtn } from "@/components/admin/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={labelCls}>
        E-mail
        <input name="email" type="email" required autoComplete="username" className={inputCls} />
      </label>
      <label className={labelCls}>
        Mot de passe
        <input name="password" type="password" required autoComplete="current-password" className={inputCls} />
      </label>
      <FormError message={state?.error} />
      <button type="submit" disabled={pending} className={primaryBtn}>
        {pending ? "Vérification…" : "Continuer"}
      </button>
    </form>
  );
}
