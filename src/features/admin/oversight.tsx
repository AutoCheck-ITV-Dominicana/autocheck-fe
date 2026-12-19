import Link from "next/link";
import {
  Activity, BarChart3, Building2, CalendarCheck, CheckCircle2,
  ShieldAlert, ShieldCheck, UsersRound,
} from "lucide-react";
import { AlertBanner } from "@/components/ui/feedback";
import { ActionLink } from "@/components/ui/controls";
import { Card, PageHeader } from "@/components/ui/layout";
import { hasAdminAccess, sectionAccess } from "@/core/access";
import { MetricsCards } from "@/features/dashboards/dashboard";
import { requireRole } from "@/features/identity/guards";
import { portalError, portalRequest } from "@/features/inspections/backend";
import { dominicanDay } from "@/shared/dates/dominican";

async function WeeklyVolume({ today, center }: { today: string; center?: string }) {
  const last = Date.parse(today + "T12:00:00Z");
  const days = Array.from({ length: 7 }, (_, index) => new Date(last - (6 - index) * 86400000).toISOString().slice(0, 10));
  const responses = await Promise.all(days.map(day => portalRequest("GET /api/reportes/inspecciones", {
    query: { desde: day, hasta: day, centroId: center, tamano: 1 },
  })));
  const points = days.map((day, index) => {
    const response = responses[index];
    return {
      day,
      volume: response?.ok ? response.body.cerradas : null,
      approved: response?.ok ? response.body.aprobadas : 0,
      rejected: response?.ok ? response.body.rechazadas : 0,
    };
  });
  const maximum = Math.max(1, ...points.map(point => point.volume ?? 0));
  const incomplete = points.some(point => point.volume === null);
  const totalClosed = points.reduce((sum, p) => sum + (p.volume ?? 0), 0);
  const totalApproved = points.reduce((sum, p) => sum + p.approved, 0);
  const totalRejected = points.reduce((sum, p) => sum + p.rejected, 0);
  const approvalRate = !incomplete && totalClosed > 0 ? Math.round((totalApproved / totalClosed) * 100) : null;

  return <div className="grid gap-5 xl:grid-cols-3">
    <Card className="space-y-4 xl:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-primary">Inspecciones en los últimos 7 días</h2>
          <p className="text-xs text-muted">Volumen consolidado por día civil en Santo Domingo</p>
        </div>
        <Link href="/admin/reportes" className="text-sm font-semibold hover:underline">Ver reportes</Link>
      </div>
      {incomplete && <p className="text-sm text-muted">Hay días cuyos totales no se pudieron consultar.</p>}
      <ul className="grid grid-cols-7 items-end gap-1.5 rounded-control border border-border-soft bg-surface-soft/50 p-3 sm:gap-3 sm:p-5">
        {points.map(({ day, volume }) => <li key={day} className="flex min-w-0 flex-col items-center text-xs">
          <div className="flex h-28 w-full flex-col items-center justify-end sm:h-40">
            <span className="mb-1 font-bold text-primary tabular-nums">{volume ?? "—"}</span>
            <span aria-hidden className="w-full max-w-12 rounded-t-control bg-brand-primary transition-all"
              style={{ height: Math.max(volume ? 8 : 2, ((volume ?? 0) / maximum * 80)) + "%" }} />
          </div>
          <time dateTime={day} className="mt-2 font-medium whitespace-nowrap text-muted">{day.slice(8)}/{day.slice(5, 7)}</time>
        </li>)}
      </ul>
    </Card>

    <Card className="flex flex-col justify-between space-y-4">
      <div>
        <h2 className="text-lg font-bold text-primary">Balance semanal</h2>
        <p className="text-xs text-muted">Proporción de veredictos en la ventana de 7 días</p>
      </div>
      <div className="flex flex-col items-center justify-center rounded-control bg-surface-soft/60 p-5 text-center">
        <p className="text-4xl font-bold text-brand-primary tabular-nums">
          {approvalRate === null ? "Sin datos" : approvalRate + "%"}
        </p>
        <p className="mt-1 text-xs font-semibold tracking-wider text-muted uppercase">Tasa de aprobación</p>
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex items-center justify-between rounded-control border border-border-soft px-3 py-2">
          <dt className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-full bg-status-approved" /> Aprobadas</dt>
          <dd className="font-bold text-primary tabular-nums">{incomplete ? "Sin datos" : totalApproved}</dd>
        </div>
        <div className="flex items-center justify-between rounded-control border border-border-soft px-3 py-2">
          <dt className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-full bg-brand-accent" /> Rechazadas</dt>
          <dd className="font-bold text-primary tabular-nums">{incomplete ? "Sin datos" : totalRejected}</dd>
        </div>
      </dl>
    </Card>
  </div>;
}

export async function AdminDashboard() {
  const admin = await requireRole("Administrador");
  if (!admin) return <AlertBanner variant="error">Sesión no disponible.</AlertBanner>;
  const today = dominicanDay();
  const [metrics, pendingCitas] = await Promise.all([
    hasAdminAccess(admin, sectionAccess.reports)
      ? portalRequest("GET /api/reportes/inspecciones", { query: { desde: today, hasta: today, centroId: admin.centroId ?? undefined } })
      : null,
    hasAdminAccess(admin, sectionAccess.centers)
      ? portalRequest("GET /api/citas", { query: { estado: "CONFIRMADA", pagina: 1, tamano: 20 } })
      : null,
  ]);
  const confirmedCount = pendingCitas?.ok ? pendingCitas.body.items.length : 0;
  const unassignedCount = pendingCitas?.ok ? pendingCitas.body.items.filter(item => !item.inspectorId).length : 0;
  const links = [
    { allowed: admin.permisos.includes("centros.gestionar"), href: "/admin/centros", title: "Centros y rampas", text: "Configura la operación y los horarios.", icon: Building2 },
    { allowed: admin.permisos.includes("usuarios.gestionar"), href: "/admin/usuarios", title: "Usuarios y roles", text: "Gestiona los accesos asignados.", icon: UsersRound },
    { allowed: admin.permisos.includes("auditoria.consultar"), href: "/admin/reportes", title: "Reportes y alertas", text: "Consulta los resultados consolidados.", icon: BarChart3 },
    { allowed: admin.permisos.includes("auditoria.consultar") && admin.centroId === null, href: "/admin/auditoria", title: "Auditoría", text: "Revisa los eventos operativos.", icon: ShieldCheck },
  ];
  return <>
    <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-surface-elevated to-surface-soft">
      <PageHeader title="Área administrativa" description={admin.centroId ? "Resumen operativo de tu centro." : "Resumen nacional de operaciones · INTRANT."} />
      <div className="flex flex-wrap gap-2">
        {hasAdminAccess(admin, sectionAccess.centers) && (
          <ActionLink href="/admin/citas"><CalendarCheck className="size-4" aria-hidden /> Asignar citas</ActionLink>
        )}
        {hasAdminAccess(admin, sectionAccess.reports) && (
          <ActionLink secondary href="/admin/reportes?vista=alertas"><ShieldAlert className="size-4" aria-hidden /> Ver alertas</ActionLink>
        )}
      </div>
    </Card>
    {pendingCitas && !pendingCitas.ok && <AlertBanner variant="error">{portalError(pendingCitas)}</AlertBanner>}
    {pendingCitas?.ok && (
      <Card className="flex flex-wrap items-center justify-between gap-4 border-s-4 border-s-brand-indicator bg-surface-soft/50">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-primary">
            {confirmedCount} {confirmedCount === 1 ? "cita confirmada" : "citas confirmadas"} {confirmedCount === 20 ? "(primera página)" : ""}
            {unassignedCount > 0 ? ` · ${unassignedCount} ${unassignedCount === 1 ? "pendiente de asignar" : "pendientes de asignar"}` : confirmedCount < 20 ? " · Sin pendientes de asignar" : ""}
          </p>
          <p className="text-xs text-muted">Asigna un inspector activo del mismo centro para iniciar la inspección.</p>
        </div>
        <ActionLink href="/admin/citas">
          <CalendarCheck className="size-4" aria-hidden /> Revisar y asignar
        </ActionLink>
      </Card>
    )}
    {metrics?.ok ? <>
      <MetricsCards metrics={metrics.body} />
      <WeeklyVolume today={today} center={admin.centroId ?? undefined} />
    </> : metrics && <AlertBanner variant="error">{portalError(metrics)}</AlertBanner>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{links.filter(link => link.allowed).map(link => {
      const Icon = link.icon;
      return <Card key={link.href} className="flex flex-col justify-between space-y-3 transition-colors hover:border-brand-primary">
        <div className="space-y-3">
          <span className="grid size-10 place-items-center rounded-control bg-surface-soft text-brand-primary"><Icon aria-hidden className="size-5" /></span>
          <h2 className="text-lg font-bold text-primary"><Link href={link.href} className="hover:underline">{link.title}</Link></h2>
          <p className="text-sm text-muted">{link.text}</p>
        </div>
        <div className="pt-1 text-xs font-semibold text-brand-primary">
          <Link href={link.href} className="inline-flex items-center gap-1 hover:underline">
            {link.icon === Building2 ? <Activity className="size-3.5" aria-hidden /> : <CheckCircle2 className="size-3.5" aria-hidden />} Abrir módulo
          </Link>
        </div>
      </Card>;
    })}</div>
  </>;
}
