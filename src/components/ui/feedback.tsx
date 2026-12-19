import type { ReactNode } from "react";
import { Button } from "./controls";

export function LoadingSkeleton({ label = "Cargando…" }: { label?: string }) {
  return <div role="status" className="space-y-2 rounded-panel border border-border-soft bg-surface-elevated p-4"><p className="text-sm text-muted">{label}</p>
    <div aria-hidden="true" className="h-9 animate-pulse rounded-control bg-surface-soft motion-reduce:animate-none" />
  </div>;
}

export function EmptyState({ message = "Sin datos" }: { message?: string }) {
  return <p role="status" className="rounded-control border border-dashed border-border-soft bg-surface-soft/40 px-4 py-6 text-center text-sm text-muted">{message}</p>;
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="space-y-2"><AlertBanner variant="error">{message}</AlertBanner>
    {retry && <Button variant="secondary" size="touch" onClick={retry}>Reintentar</Button>}
  </div>;
}

export function AlertBanner({ children, variant = "notice" }: { children: ReactNode; variant?: "notice" | "error" }) {
  return <div role={variant === "error" ? "alert" : "status"}
    className={variant === "error"
      ? "rounded-control border border-status-rejected/30 border-s-2 border-s-status-rejected bg-status-rejected-bg/60 p-3 text-sm font-medium text-status-rejected"
      : "rounded-control border border-border-soft border-s-2 border-s-brand-indicator bg-surface-soft p-3 text-sm text-primary"}>{children}</div>;
}

export function Toast({ message, variant = "notice", onDismiss }: {
  message: string; variant?: "notice" | "error"; onDismiss?: () => void;
}) {
  return <div className="flex flex-wrap items-start gap-2">
    <AlertBanner variant={variant}>{message}</AlertBanner>
    {onDismiss && <Button variant="secondary" onClick={onDismiss}>Descartar notificación</Button>}
  </div>;
}
