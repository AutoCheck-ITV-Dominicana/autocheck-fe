import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./classes";

const control = "w-full min-w-0 min-h-12 rounded-control border border-border-control bg-surface-elevated px-3 py-2 text-sm text-primary transition-colors placeholder:text-subtle hover:border-brand-primary/50 focus:border-brand-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-primary/40 disabled:cursor-not-allowed disabled:bg-surface-soft aria-invalid:border-status-rejected";

type ButtonProps = Omit<ComponentProps<"button">, "size"> & {
  variant?: "primary" | "secondary" | "danger" | "accent";
  size?: "default" | "touch";
};

export function Button({ variant = "primary", size = "default", type = "button", className, ...props }: ButtonProps) {
  return <button {...props} type={type} className={cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    size === "touch" ? "min-h-11 min-w-11" : "min-h-10",
    variant === "primary" && "bg-brand-primary text-on-brand hover:bg-brand-primary-hover",
    variant === "secondary" && "border border-border-control bg-surface-elevated text-primary hover:border-brand-primary/60 hover:bg-surface-soft",
    variant === "accent" && "bg-brand-accent text-on-brand hover:bg-status-alert",
    variant === "danger" && "bg-status-rejected text-on-brand hover:opacity-95",
    className,
  )} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} className={cn(control, className)} />;
}

export function ActionLink({ secondary = false, className, ...props }: ComponentProps<typeof Link> & { secondary?: boolean }) {
  return <Link {...props} className={cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-semibold transition-colors",
    secondary ? "border border-brand-primary/70 bg-surface-elevated text-brand-primary hover:bg-surface-soft"
      : "bg-brand-primary text-on-brand hover:bg-brand-primary-hover", className,
  )} />;
}

export function ButtonLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-border-control bg-surface-elevated px-4 py-2 text-sm font-semibold text-primary transition-colors hover:border-brand-primary/60 hover:bg-surface-soft",
    className,
  )} />;
}

export function LabeledControl({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid content-start gap-1.5 text-sm font-medium text-primary">
    <span className="text-xs font-semibold tracking-wide text-muted">{label}</span>{children}
  </label>;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select {...props} className={cn(control, className)} />;
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<"textarea">) {
  return <textarea {...props} rows={rows} className={cn(control, "resize-y", className)} />;
}

export function Checkbox({ label, className, ...props }: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) {
  return <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-primary">
    <input {...props} type="checkbox" className={cn("size-5 rounded-sm border-border-soft accent-brand-primary", className)} />{label}
  </label>;
}

export function RadioGroup({ legend, name, options, value, onChange, disabled }: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  value: string;
  onChange(value: string): void;
  disabled?: boolean;
}) {
  return <fieldset disabled={disabled} className="space-y-1.5">
    <legend className="text-sm font-semibold text-primary">{legend}</legend>
    {options.map((option) => <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input type="radio" name={name} value={option.value} disabled={option.disabled} checked={value === option.value}
        onChange={() => onChange(option.value)} className="size-5 accent-brand-primary" />{option.label}
    </label>)}
  </fieldset>;
}

export function DatePicker(props: Omit<ComponentProps<"input">, "type" | "value" | "defaultValue"> & {
  value?: string; defaultValue?: string;
}) {
  // Native date inputs emit YYYY-MM-DD. Keep the civil day intact across host timezones.
  return <Input {...props} type="date" data-time-zone="America/Santo_Domingo" />;
}
