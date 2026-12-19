"use client";

import { useMemo } from "react";
import { WheelPicker } from "./wheel-picker";

const MIN_YEAR = 1900;

export function YearWheelPicker({
  id,
  name,
  value,
  onChange,
  onBlur,
  disabled,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  minYear = MIN_YEAR,
  maxYear = 2100,
}: {
  id: string;
  name?: string;
  value: string;
  onChange(value: string): void;
  onBlur?(): void;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  minYear?: number;
  maxYear?: number;
}) {
  const options = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      const label = String(y);
      list.push({ value: label, label });
    }
    return list;
  }, [minYear, maxYear]);

  return (
    <WheelPicker
      id={id}
      name={name}
      ariaLabel="Año"
      numeric
      upLabel="Año más reciente"
      downLabel="Año anterior"
      options={options}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
    />
  );
}
