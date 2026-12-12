import type { Conteos } from "@/shared/api/contract.generated";

export function InspectionCounts({ m, l, md, g }: Conteos) {
  return <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <div className="rounded-control border border-border-soft bg-surface-soft p-3.5">
      <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Límite de leves (M)</dt>
      <dd className="mt-1 text-2xl font-bold text-primary tabular-nums">{m}</dd>
    </div>
    <div className="rounded-control border border-border-soft bg-surface-soft p-3.5">
      <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Leves</dt>
      <dd className="mt-1 text-2xl font-bold text-brand-primary tabular-nums">{l}</dd>
    </div>
    <div className="rounded-control border border-border-soft bg-status-pending-bg/50 p-3.5">
      <dt className="text-xs font-semibold tracking-wider text-status-pending uppercase">Medianos</dt>
      <dd className="mt-1 text-2xl font-bold text-status-pending tabular-nums">{md}</dd>
    </div>
    <div className="rounded-control border border-border-soft bg-status-rejected-bg/50 p-3.5">
      <dt className="text-xs font-semibold tracking-wider text-status-rejected uppercase">Graves</dt>
      <dd className="mt-1 text-2xl font-bold text-status-rejected tabular-nums">{g}</dd>
    </div>
  </dl>;
}
