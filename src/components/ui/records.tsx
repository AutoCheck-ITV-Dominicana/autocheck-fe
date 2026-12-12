import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState } from "./feedback";
import { Card } from "./layout";

export function RecordTable({ title, columns, rows, empty = "No hay resultados.", actions, compact = false }: {
  title: string; columns: readonly string[]; rows: readonly { id: string; cells: ReactNode[] }[]; empty?: string; actions?: ReactNode; compact?: boolean;
}) {
  const cellPad = compact ? "px-2 py-2" : "p-3";
  return <Card className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-primary">{title}</h2>
      {actions}
    </div>
    {rows.length ? <div tabIndex={0} role="region" aria-label={title} className="overflow-x-auto rounded-control border border-border-soft">
      <table className={compact ? "w-full text-left text-xs" : "w-full text-left text-sm"} aria-label={title}>
        <thead className={compact ? "bg-surface-soft text-[11px] font-semibold tracking-wider text-muted uppercase" : "bg-surface-soft text-xs font-semibold tracking-wider text-muted uppercase"}><tr>{columns.map(column =>
          <th key={column} scope="col" className={cellPad}>{column}</th>)}</tr></thead>
        <tbody className="divide-y divide-border-soft">{rows.map(row => <tr key={row.id} className="transition-colors hover:bg-surface-soft/50">
          {row.cells.map((cell, index) => <td key={index} className={`${cellPad} align-middle`}>{cell}</td>)}
        </tr>)}</tbody>
      </table>
    </div> : <EmptyState message={empty} />}
  </Card>;
}

export function Pager({ path, page, more, filters, cursor }: {
  path: string; page: number; more?: boolean; cursor?: string | null;
  filters?: Record<string, string | undefined>;
}) {
  const url = (values: Record<string, string | undefined>) => ({
    pathname: path, query: Object.fromEntries(Object.entries({ ...filters, ...values }).filter(([, value]) => value !== undefined)),
  });
  const hasPrev = page > 1;
  const hasNext = page < 500000 && Boolean(cursor || more);

  return <nav aria-label="Paginación" className="flex justify-end pt-1">
    <div className="inline-flex flex-wrap items-center gap-1 rounded-panel border border-border-soft bg-surface-elevated p-1 text-xs shadow-xs">
      {hasPrev ? (
        <Link
          className="inline-flex min-h-11 items-center gap-1 rounded-control px-3 py-1.5 font-semibold text-primary no-underline transition-colors hover:bg-surface-soft"
          href={url({ pagina: String(page - 1), cursor: undefined })}
        >
          <ChevronLeft className="size-3.5" aria-hidden /> Anterior
        </Link>
      ) : (
        <span aria-disabled="true" className="inline-flex min-h-11 items-center gap-1 rounded-control px-3 py-1.5 font-medium text-muted select-none">
          <ChevronLeft className="size-3.5" aria-hidden /> Anterior
        </span>
      )}

      <span aria-current="page" className="inline-flex min-h-11 items-center rounded-control bg-surface-soft px-3.5 py-1.5 font-semibold text-brand-primary">
        Página {page}
      </span>

      {hasNext ? (
        <Link
          className="inline-flex min-h-11 items-center gap-1 rounded-control bg-brand-primary px-3 py-1.5 font-semibold text-on-brand no-underline transition-colors hover:bg-brand-primary-hover"
          href={url({ pagina: String(page + 1), cursor: cursor || undefined })}
        >
          Siguiente <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      ) : (
        <span aria-disabled="true" className="inline-flex min-h-11 items-center gap-1 rounded-control px-3 py-1.5 font-medium text-muted select-none">
          Siguiente <ChevronRight className="size-3.5" aria-hidden />
        </span>
      )}
    </div>
  </nav>;
}
