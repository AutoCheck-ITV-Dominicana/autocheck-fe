import { cn } from "./classes";

const statuses = {
  LIBRE: "bg-status-approved-bg text-status-approved border-status-approved/25",
  RETENIDO: "bg-status-pending-bg text-status-pending border-status-pending/25",
  CONFIRMADO: "bg-brand-tint text-brand-primary border-brand-primary/25",
  Aprobado: "bg-status-approved-bg text-status-approved border-status-approved/25",
  Rechazado: "bg-status-rejected-bg text-status-rejected border-status-rejected/25",
  "Anomalía preventiva": "bg-status-alert-bg text-status-alert border-status-alert/25",
  Activo: "bg-status-approved-bg text-status-approved border-status-approved/25",
  Inactivo: "bg-surface-subtle text-muted border-border-soft",
} as const;

const dots = {
  LIBRE: "bg-status-approved",
  RETENIDO: "bg-status-pending",
  CONFIRMADO: "bg-brand-primary",
  Aprobado: "bg-status-approved",
  Rechazado: "bg-status-rejected",
  "Anomalía preventiva": "bg-status-alert",
  Activo: "bg-status-approved",
  Inactivo: "bg-subtle",
} as const;

export function Badge({ status }: { status: keyof typeof statuses }) {
  return <span className={cn(
    "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-1 text-xs leading-5 font-semibold wrap-anywhere",
    statuses[status],
  )}>
    <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dots[status])} />
    {status}
  </span>;
}
