"use client";

import { useActionState, useState } from "react";
import { saveSource } from "@/app/admin/actions";
import { FormError, inputCls, labelCls, primaryBtn } from "./ui";

type Initial = { id: string; kind: "site" | "contact" | "magasin"; name: string; url: string | null; phone: string | null; privateNote: string };

/** Création, ou modification quand `initial` est fourni. Site web et téléphone sont remplissables pour tous les types. */
export function SourceForm({ initial }: { initial?: Initial }) {
  const [state, action, pending] = useActionState(saveSource, undefined);
  const [kind, setKind] = useState<string>(initial?.kind ?? "site");
  return (
    <form action={action} className="cut grid gap-4 bg-nuit p-5 sm:grid-cols-2">
      {initial && <input type="hidden" name="id" value={initial.id} />}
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
        <input name="name" required maxLength={80} defaultValue={initial?.name} className={inputCls} placeholder={kind === "contact" ? "Mon cousin (Zalando)" : "Zara Cotonou"} />
      </label>
      <label className={labelCls}>
        Site web
        <input name="url" type="url" placeholder="https://…" defaultValue={initial?.url ?? ""} className={inputCls} />
      </label>
      <label className={labelCls}>
        Téléphone (privé)
        <input name="phone" inputMode="tel" maxLength={40} placeholder="+229 …" defaultValue={initial?.phone ?? ""} className={inputCls} />
      </label>
      <label className={`${labelCls} sm:col-span-2`}>
        Note privée
        <input name="privateNote" maxLength={500} defaultValue={initial?.privateNote} className={inputCls} />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <FormError message={state?.error} />
        {state?.ok && <p className="text-sm text-azur">{initial ? "Source mise à jour." : "Source enregistrée."}</p>}
        <button type="submit" disabled={pending} className={`${primaryBtn} sm:ml-auto`}>
          {pending ? "Enregistrement…" : initial ? "Mettre à jour" : "Enregistrer la source"}
        </button>
      </div>
    </form>
  );
}
