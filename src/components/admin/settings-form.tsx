"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/admin/actions";
import { FormError, inputCls, labelCls, primaryBtn } from "./ui";

type Initial = {
  ownerName: string;
  birthdayDay: number;
  birthdayMonth: number;
  notifyMode: "anonyme" | "detaille" | "resume";
  notifyEmail: string;
  defaultCurrency: string;
  momoMtn: string;
  momoMoov: string;
  momoName: string;
  quote: string;
};

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export function SettingsForm({ initial }: { initial: Initial }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="flex flex-col gap-8">
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-display text-2xl font-extrabold uppercase tracking-wide">L&apos;anniversaire</legend>
        <label className={labelCls}>
          Prénom affiché
          <input name="ownerName" defaultValue={initial.ownerName} required maxLength={60} className={inputCls} />
        </label>
        <label className={labelCls}>
          Jour
          <input name="birthdayDay" type="number" min={1} max={31} defaultValue={initial.birthdayDay} className={inputCls} />
        </label>
        <label className={labelCls}>
          Mois
          <select name="birthdayMonth" defaultValue={initial.birthdayMonth} className={inputCls}>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className={`${labelCls} sm:col-span-3`}>
          Phrase sous le compte à rebours
          <input name="quote" defaultValue={initial.quote} required maxLength={160} className={`${inputCls} font-serif text-lg italic`} />
        </label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-display text-2xl font-extrabold uppercase tracking-wide">Notifications</legend>
        <label className={labelCls}>
          Quand un item est réservé ou offert
          <select name="notifyMode" defaultValue={initial.notifyMode} className={inputCls}>
            <option value="anonyme">E-mail anonyme (garde la surprise)</option>
            <option value="detaille">E-mail détaillé (item et prénom)</option>
            <option value="resume">Un résumé par jour, sans détail</option>
          </select>
        </label>
        <label className={labelCls}>
          Adresse de réception
          <input name="notifyEmail" type="email" defaultValue={initial.notifyEmail} maxLength={200} className={inputCls} />
        </label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-display text-2xl font-extrabold uppercase tracking-wide">Mobile Money</legend>
        <label className={labelCls}>
          Numéro MTN MoMo
          <input name="momoMtn" defaultValue={initial.momoMtn} inputMode="tel" maxLength={30} className={`${inputCls} tabular`} placeholder="+229 …" />
        </label>
        <label className={labelCls}>
          Numéro Moov Money
          <input name="momoMoov" defaultValue={initial.momoMoov} inputMode="tel" maxLength={30} className={`${inputCls} tabular`} placeholder="+229 …" />
        </label>
        <label className={labelCls}>
          Nom du titulaire
          <input name="momoName" defaultValue={initial.momoName} maxLength={80} className={inputCls} />
        </label>
        <label className={labelCls}>
          Devise par défaut
          <select name="defaultCurrency" defaultValue={initial.defaultCurrency} className={inputCls}>
            {["XOF", "EUR", "USD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </fieldset>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <FormError message={state?.error} />
        {state?.ok && <p className="text-sm text-azur">Réglages enregistrés.</p>}
        <button type="submit" disabled={pending} className={`${primaryBtn} sm:ml-auto`}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
