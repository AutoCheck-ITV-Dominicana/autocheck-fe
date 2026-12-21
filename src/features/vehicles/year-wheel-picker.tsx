"use client";

import { useMemo } from "react";
import { WheelPicker } from "./wheel-picker";

export function YearWheelPicker({
  id,
  name,
  value,
  onChange,
  onBlur,
  disabled,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  minYear,
  maxYear,
  existingYear,
}: {
  id: string;
  name?: string;
  value: string;
  onChange(value: string): void;
  onBlur?(): void;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  minYear: number;
  maxYear: number;
  existingYear?: number;
}) {
  const options = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) {
      const label = String(y);
      list.push({ value: label, label });
    }
    if (existingYear !== undefined && (existingYear < minYear || existingYear > maxYear)) {
      const legacy = { value: String(existingYear), label: String(existingYear) };
      if (existingYear < minYear) list.push(legacy);
      else list.unshift(legacy);
    }
    return list;
  }, [minYear, maxYear, existingYear]);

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
