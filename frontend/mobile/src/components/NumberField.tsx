import { useEffect, useState } from "react";

/**
 * Input angka yang bisa diketik bebas. Nilai disimpan ke profil begitu valid (dalam rentang),
 * dan dikoreksi ke batas min/maks saat kolom ditinggalkan. Ini mencegah bug lama: nilai langsung
 * dipaksa ke batas bawah pada setiap ketikan, sehingga "2" langsung menjadi "13".
 */
export function NumberField({
  id,
  value,
  min,
  max,
  decimal = false,
  onCommit,
  className,
}: {
  id?: string;
  value: number;
  min: number;
  max: number;
  decimal?: boolean;
  onCommit: (val: number) => void;
  className: string;
}) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  const parse = (raw: string): number | null => {
    const n = Number(raw.replace(",", "."));
    return raw.trim() !== "" && Number.isFinite(n) ? n : null;
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      autoComplete="off"
      value={text}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        const allowed = decimal ? /^\d{0,3}([.,]\d{0,1})?$/ : /^\d{0,3}$/;
        if (!allowed.test(raw)) return;
        setText(raw);
        const n = parse(raw);
        if (n !== null && n >= min && n <= max) onCommit(n);
      }}
      onBlur={() => {
        setFocused(false);
        const n = parse(text);
        const finalValue = n === null ? value : Math.min(max, Math.max(min, n));
        setText(String(finalValue));
        onCommit(finalValue);
      }}
      className={className}
    />
  );
}
