import type { ReactNode } from "react";
import { cn } from "./classes";
import { dominicanDateTime } from "@/shared/dates/dominican";
import { Card } from "./layout";

export function UpdatedAt({ at }: { at: string | null }) {
  return <p className="text-xs font-medium text-muted">Última actualización: {at
    ? <time dateTime={at}>{dominicanDateTime(at)} (Santo Domingo)</time>
    : "Sin datos"}</p>;
}

export function StatCard({ title, closed, value, updatedAt, anomaly, icon, subtitle, highlight = false }: {
  title: string;
  closed: number;
  value: string | number | null;
  updatedAt?: string | null;
  anomaly?: { approved: number; total: 21; from: string; to: string };
  icon?: ReactNode;
  subtitle?: string;
  highlight?: boolean;
}) {
  const display = closed <= 0 || value === null || (typeof value === "number" && !Number.isFinite(value))
    ? "Sin datos" : value;

  return <Card className={cn("flex flex-col justify-between gap-3", highlight && "border-s-4 border-s-brand-accent")}>
    <div className="flex items-start justify-between gap-2">
      <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">{title}</h2>
      {icon && <span className="grid size-8 shrink-0 place-items-center rounded-control bg-surface-soft text-brand-primary">{icon}</span>}
    </div>
    <div>
      <p className="text-3xl font-bold tracking-tight text-primary tabular-nums">{display}</p>
      {subtitle && <p className="mt-1 text-xs font-medium text-muted">{subtitle}</p>}
    </div>
    {updatedAt !== undefined && <UpdatedAt at={updatedAt} />}
    {anomaly && <p className="rounded-control bg-status-alert-bg px-3 py-2 text-xs font-medium text-status-alert">
      Anomalía preventiva. {anomaly.approved} de {anomaly.total} inspecciones aprobadas, del {dominicanDateTime(anomaly.from)}
      {" al "}{dominicanDateTime(anomaly.to)} (Santo Domingo).
    </p>}
  </Card>;
}
