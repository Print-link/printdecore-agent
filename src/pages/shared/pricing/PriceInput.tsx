import { useState } from "react";

/** A price box. Keeps what's typed ("0.", "1.50") while the number behind it changes. */
export function PriceInput({ value, onChange, ...rest }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const [text, setText] = useState("");
  const shown = (Number(text) || 0) === value ? text : value ? String(value) : "";
  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      value={shown}
      onChange={(e) => {
        const next = e.target.value.replace(",", ".").replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
        setText(next);
        onChange(Number(next) || 0);
      }}
    />
  );
}
