import type { ReactNode } from "react";

export const inputClass = "mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 focus:border-marino focus:outline-none";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-base font-semibold text-slate-800">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-slate-500">{hint}</span>}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={inputClass} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={inputClass} />;
}

/** Pregunta Sí / No / No sé. «No sé» deja el dato vacío y el requisito queda en revisión. */
export function YesNoUnknown({ name, label, defaultValue }: { name: string; label: string; defaultValue?: boolean | null }) {
  const v = defaultValue === true ? "si" : defaultValue === false ? "no" : "";
  return (
    <Field label={label}>
      <Select name={name} defaultValue={v}>
        <option value="">No sé todavía</option>
        <option value="si">Sí</option>
        <option value="no">No</option>
      </Select>
    </Field>
  );
}

export function parseTri(v: FormDataEntryValue | null): boolean | null {
  return v === "si" ? true : v === "no" ? false : null;
}
