"use client";

import { useActionState, useState } from "react";
import { saveSource } from "@/app/admin/actions";
import { FormError, inputCls, labelCls, primaryBtn } from "./ui";

export function SourceForm() {
  const [state, action, pending] = useActionState(saveSource, undefined);
  const [kind, setKind] = useState("site");
  return (
    <form action={action} className="cut grid gap-4 bg-nuit p-5 sm:grid-cols-2">
      <label className={labelCls}>
        Type
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls}>
          <option value="site">Site</option>
          <option value="magasin">Magasin</option>
          <option value="contact">Contact</option>
        </select>
      </label>
      <label className={labelCls}>
        Nom
        <input name="name" required maxLength={80} className={inputCls} placeholder={kind === "contact" ? "Mon cousin (Zalando)" : "Zara Cotonou"} />
      </label>
      <label className={labelCls}>
        {kind === "contact" ? "Téléphone" : "Site web"}
        {kind === "contact" ? (
          <input name="phone" inputMode="tel" maxLength={40} className={inputCls} />
        ) : (
          <input name="url" type="url" placeholder="https://…" className={inputCls} />
        )}
      </label>
      <label className={labelCls}>
        Note privée
        <input name="privateNote" maxLength={500} className={inputCls} />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <FormError message={state?.error} />
        {state?.ok && <p className="text-sm text-azur">Source enregistrée.</p>}
        <button type="submit" disabled={pending} className={`${primaryBtn} sm:ml-auto`}>
          {pending ? "Enregistrement…" : "Enregistrer la source"}
        </button>
      </div>
    </form>
  );
}
