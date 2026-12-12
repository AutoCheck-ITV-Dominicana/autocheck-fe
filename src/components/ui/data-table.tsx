import type { ReactNode } from "react";
import { Button, ButtonLink } from "./controls";
import { EmptyState, ErrorState, LoadingSkeleton } from "./feedback";
import { UpdatedAt } from "./statistics";

export const defaultPageSize = 20;

type TableState<T> =
  | { status: "loading" }
  | { status: "error"; message: string; retry: () => void }
  | { status: "ready"; rows: readonly T[]; hasNext: boolean };

type Pagination = { page: number; onPageChange(page: number): void; pageHref?: never; cursors?: never }
  | { page: number; onPageChange?: never; pageHref(page: number): string | undefined; cursors?: never }
  | { page?: never; onPageChange?: never; pageHref?: never; cursors: { first?: string; next?: string } };

export function DataTable<T>({ caption, columns, state, rowKey, page, onPageChange, pageHref, cursors, filters, updatedAt, emptyMessage }: {
  caption: string;
  columns: readonly { id: string; heading: string; render(row: T): ReactNode }[];
  state: TableState<T>;
  rowKey(row: T): string;
  filters?: ReactNode;
  updatedAt?: string | null;
  emptyMessage?: string;
} & Pagination) {
  function pageControl(label: string, target: number, enabled: boolean) {
    const href = enabled ? pageHref?.(target) : undefined;
    return href ? <ButtonLink href={href} prefetch={false}>{label}</ButtonLink>
      : <Button variant="secondary" size="touch" disabled={!enabled || !onPageChange}
        onClick={onPageChange && (() => onPageChange(target))}>{label}</Button>;
  }
  return <section aria-label={caption} className="space-y-4">
    {filters}
    {updatedAt !== undefined && <UpdatedAt at={updatedAt} />}
    {state.status === "loading" && <LoadingSkeleton />}
    {state.status === "error" && <ErrorState message={state.message} retry={state.retry} />}
    {state.status === "ready" && <>
      {state.rows.length === 0 ? <EmptyState message={emptyMessage} /> : <div role="region" aria-label={"Tabla desplazable · " + caption} tabIndex={0} className="overflow-x-auto rounded-control border border-border-soft">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-soft text-xs font-semibold tracking-wider text-muted uppercase"><tr>{columns.map((column) =>
            <th scope="col" key={column.id} className="p-3">{column.heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-border-soft">{state.rows.slice(0, defaultPageSize).map((row) =>
            <tr key={rowKey(row)} className="transition-colors hover:bg-surface-soft/50">{columns.map((column) =>
              <td key={column.id} className="p-3 align-top">{column.render(row)}</td>)}</tr>)}</tbody>
        </table>
      </div>}
      {page !== undefined && <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span aria-live="polite" className="text-sm font-medium text-muted">Página {page}</span>
        <div className="flex flex-wrap items-center gap-2">
          {pageControl("Anterior", page - 1, page > 1)}
          {pageControl("Siguiente", page + 1, state.hasNext)}
        </div>
      </nav>}
      {cursors && (cursors.first || cursors.next) && <nav aria-label="Paginación" className="flex flex-wrap items-center gap-2 pt-1">
        {cursors.first && <ButtonLink href={cursors.first} prefetch={false}>Primera página</ButtonLink>}
        {cursors.next && <ButtonLink href={cursors.next} prefetch={false}>Siguiente</ButtonLink>}
      </nav>}
    </>}
  </section>;
}
