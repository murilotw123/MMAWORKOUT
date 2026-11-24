"use client";
import clsx from "clsx";
import { useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Button } from "./primitives";
import { Sheet, useUi } from "./overlay";

const fieldBase =
  "w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-fg placeholder:text-subtle outline-none transition-colors focus:border-accent/60 focus:ring-2 focus:ring-accent/20 disabled:opacity-60";

export function Label({ children, htmlFor, required }: { children: ReactNode; htmlFor?: string; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted">
      {children}
      {required && <span className="ml-0.5 text-danger">*</span>}
    </label>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={clsx(fieldBase, "h-11", className)} {...rest} />;
}
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx(fieldBase, "min-h-20 py-2.5", className)} {...rest} />;
}
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={clsx(fieldBase, "h-11 appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-9", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest}>
      {children}
    </select>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 py-2 text-left">
      <span>
        <span className="block text-sm text-fg">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
      <span className={clsx("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-accent" : "bg-surface-3")}>
        <span className={clsx("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform", checked ? "translate-x-5.5" : "translate-x-0.5")} />
      </span>
    </button>
  );
}

/** Escala de pílulas (1–5 ou 1–10). */
export function Scale({ value, onChange, min = 1, max = 5, lowLabel, highLabel }: { value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; lowLabel?: string; highLabel?: string }) {
  const items = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div>
      <div className="flex gap-1">
        {items.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(value === n ? null : n)}
            className={clsx(
              "h-10 flex-1 rounded-lg text-sm font-medium transition-colors",
              value === n ? "bg-accent text-black" : value !== null && n < value ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted hover:text-fg",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      {(lowLabel || highLabel) && (
        <div className="mt-1 flex justify-between text-[10px] text-subtle">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// FormBuilder: formulários declarativos com validação
// ---------------------------------------------------------------------------
export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "number" | "date" | "time" | "select" | "textarea" | "scale" | "toggle" | "email";
  required?: boolean;
  min?: number;
  max?: number;
  step?: number | "any";
  options?: { value: string; label: string }[];
  placeholder?: string;
  help?: ReactNode;
  unit?: string;
  half?: boolean;
  lowLabel?: string;
  highLabel?: string;
  list?: string[];
  hidden?: (values: FormValues) => boolean;
};

export type FormValues = Record<string, string | number | boolean | null>;

export function validate(fields: FieldDef[], values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (f.hidden?.(values)) continue;
    const v = values[f.name];
    const empty = v === null || v === undefined || v === "";
    if (f.required && empty) {
      errors[f.name] = "Campo obrigatório";
      continue;
    }
    if (empty) continue;
    if (f.type === "number" || f.type === "scale") {
      const n = Number(v);
      if (Number.isNaN(n)) errors[f.name] = "Número inválido";
      else if (f.min !== undefined && n < f.min) errors[f.name] = `Mínimo ${f.min}`;
      else if (f.max !== undefined && n > f.max) errors[f.name] = `Máximo ${f.max}`;
    }
    if (f.type === "email" && typeof v === "string" && !/^\S+@\S+\.\S+$/.test(v)) errors[f.name] = "E-mail inválido";
  }
  return errors;
}

/** Normaliza: strings vazias viram null; números são convertidos. */
export function normalize(fields: FieldDef[], values: FormValues): FormValues {
  const out: FormValues = {};
  for (const f of fields) {
    if (f.hidden?.(values)) {
      out[f.name] = null;
      continue;
    }
    const v = values[f.name];
    if (f.type === "toggle") out[f.name] = Boolean(v);
    else if (v === "" || v === undefined || v === null) out[f.name] = null;
    else if (f.type === "number" || f.type === "scale") out[f.name] = Number(v);
    else out[f.name] = typeof v === "string" ? v.trim() : v;
  }
  return out;
}

export function FieldInput({ f, value, onChange, error }: { f: FieldDef; value: FormValues[string]; onChange: (v: FormValues[string]) => void; error?: string }) {
  const id = `f-${f.name}`;
  let control: ReactNode;
  switch (f.type) {
    case "textarea":
      control = <Textarea id={id} value={(value as string) ?? ""} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "select":
      control = (
        <Select id={id} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
          {!f.required && <option value="">—</option>}
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
      break;
    case "scale":
      control = <Scale value={value === null || value === "" || value === undefined ? null : Number(value)} onChange={onChange} min={f.min ?? 1} max={f.max ?? 5} lowLabel={f.lowLabel} highLabel={f.highLabel} />;
      break;
    case "toggle":
      return <Toggle checked={Boolean(value)} onChange={onChange} label={f.label} description={f.help} />;
    default:
      control = (
        <div className="relative">
          <Input
            id={id}
            type={f.type}
            inputMode={f.type === "number" ? "decimal" : undefined}
            step={f.type === "number" ? (f.step ?? "any") : undefined}
            min={f.min}
            max={f.max}
            list={f.list ? `${id}-list` : undefined}
            value={value === null || value === undefined ? "" : String(value)}
            placeholder={f.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={f.unit ? "pr-12" : undefined}
          />
          {f.unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-subtle">{f.unit}</span>}
          {f.list && (
            <datalist id={`${id}-list`}>
              {f.list.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          )}
        </div>
      );
  }
  return (
    <div>
      <Label htmlFor={id} required={f.required}>
        {f.label}
      </Label>
      {control}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : f.help ? <p className="mt-1 text-[11px] leading-4 text-subtle">{f.help}</p> : null}
    </div>
  );
}

export function FormFields({ fields, values, setValues, errors }: { fields: FieldDef[]; values: FormValues; setValues: (fn: (v: FormValues) => FormValues) => void; errors: Record<string, string> }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4">
      {fields
        .filter((f) => !f.hidden?.(values))
        .map((f) => (
          <div key={f.name} className={f.half ? "col-span-1" : "col-span-2"}>
            <FieldInput f={f} value={values[f.name]} error={errors[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
          </div>
        ))}
    </div>
  );
}

/**
 * Sheet com formulário completo: valida, normaliza, mostra carregamento e
 * mensagens de sucesso/erro. onSubmit recebe valores normalizados.
 */
export function FormSheet({
  open,
  onClose,
  title,
  fields,
  initial,
  onSubmit,
  onDelete,
  submitLabel = "Salvar",
  successMessage = "Salvo com sucesso",
  intro,
  extra,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  fields: FieldDef[];
  initial: FormValues;
  onSubmit: (values: FormValues) => Promise<unknown>;
  onDelete?: () => Promise<unknown>;
  submitLabel?: string;
  successMessage?: string;
  intro?: ReactNode;
  extra?: (values: FormValues, setValues: (fn: (v: FormValues) => FormValues) => void) => ReactNode;
}) {
  const { toast, confirm } = useUi();
  const [values, setValues] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  // Reinicia o formulário sempre que a sheet é aberta (ajuste de estado durante o render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValues(initial);
      setErrors({});
    }
  }

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const errs = validate(fields, values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast("Revise os campos destacados.", "error");
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ ...values, ...normalize(fields, values) });
      toast(successMessage);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Erro ao salvar", "error");
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    if (!onDelete) return;
    const ok = await confirm({ title: "Excluir registro?", message: "Esta ação não pode ser desfeita. O histórico de auditoria manterá uma cópia do registro excluído.", confirmLabel: "Excluir", danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      await onDelete();
      toast("Registro excluído");
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Erro ao excluir", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          {onDelete && (
            <Button type="button" variant="danger" onClick={del} disabled={busy}>
              Excluir
            </Button>
          )}
          <Button type="submit" form="form-sheet" className="flex-1" loading={busy}>
            {submitLabel}
          </Button>
        </div>
      }
    >
      <form id="form-sheet" onSubmit={submit} noValidate>
        {intro && <div className="mb-4">{intro}</div>}
        <FormFields fields={fields} values={values} setValues={setValues} errors={errors} />
        {extra?.(values, setValues)}
      </form>
    </Sheet>
  );
}
