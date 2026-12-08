type V = string | number | null | undefined;
export function Field({ label, name, type = "text", defaultValue, required, placeholder, inputMode, step }:
  { label: string; name: string; type?: string; defaultValue?: V; required?: boolean; placeholder?: string; inputMode?: "text" | "tel" | "decimal" | "numeric" | "email"; step?: string }) {
  return (
    <label>{label}
      <input name={name} type={type} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} inputMode={inputMode} step={step} />
    </label>
  );
}
export function Select({ label, name, options, defaultValue, value, onChange, blank }:
  { label: string; name: string; options: readonly string[]; defaultValue?: V; value?: string; onChange?: (v: string) => void; blank?: string }) {
  const props = value !== undefined ? { value, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange?.(e.target.value) } : { defaultValue: (defaultValue as string) ?? "" };
  return (
    <label>{label}
      <select name={name} {...props}>
        {blank !== undefined && <option value="">{blank}</option>}
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}
export function TextArea({ label, name, defaultValue }: { label: string; name: string; defaultValue?: V }) {
  return <label>{label}<textarea name={name} rows={3} defaultValue={defaultValue ?? ""} /></label>;
}
