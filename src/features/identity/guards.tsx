import "server-only";
import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { Plus } from "lucide-react";
import type { Rol } from "@/shared/api/contract.generated";
import { ActionLink } from "@/components/ui/controls";
import { AppShell, PageHeader, Topbar } from "@/components/ui/layout";
import { AlertBanner, LoadingSkeleton } from "@/components/ui/feedback";
import { hasAdminAccess, sectionAccess } from "@/core/access";
import { PortalNav, type PortalItem } from "./portal-nav";
import { readServerProfile } from "./session-server";
import { SessionControls } from "./session-controls";

export async function requireRole(role: Rol) {
  const session = await readServerProfile();
  if (session.state === "renew") redirect("/login?renovar=1");
  if (session.state === "anonymous") {
    if ("result" in session && session.result?.error?.codigo === "SESION_EXPIRADA") redirect("/sesion-expirada");
    redirect("/login");
  }
  if (session.state === "denied") notFound();
  if (session.state === "active" && session.perfil.rol !== role) notFound();
  return session.state === "active" ? session.perfil : null;
}

const portalSubtitles: Record<Rol, string> = {
  Ciudadano: "Portal Ciudadano",
  Inspector: "Gestión de Inspecciones",
  Administrador: "Operaciones INTRANT",
};

async function RoleLayout({ role, children }: { role: Rol; children: ReactNode }) {
  const profile = await requireRole(role);
  if (!profile) return <AlertBanner variant="error">No se pudo validar la sesión.</AlertBanner>;
  const items: PortalItem[] = role === "Ciudadano" ? [
    { label: "Panel ciudadano", href: "/ciudadano", icon: "dashboard" },
    { label: "Mis vehículos", href: "/ciudadano/vehiculos", icon: "vehicles" },
    { label: "Mis citas", href: "/ciudadano/citas", icon: "appointments" },
    { label: "Historial de inspecciones", href: "/ciudadano/historial", icon: "history" },
    { label: "Mis certificados", href: "/ciudadano/certificados", icon: "certificates" },
    { label: "Mi perfil", href: "/ciudadano/perfil", icon: "profile" },
    { label: "Soporte", href: "/ciudadano/soporte", icon: "support" },
  ] : role === "Inspector" ? [
    { label: "Mesa de inspección", href: "/inspector", icon: "dashboard" },
    { label: "Buscar vehículo", href: "/inspector/vehiculos", icon: "search" },
  ] : [
    { label: "Panel operativo", href: "/admin", icon: "dashboard" },
    ...hasAdminAccess(profile, sectionAccess.centers) ? [
      { label: "Centros y rampas", href: "/admin/centros", icon: "centers" as const },
      { label: "Asignar citas", href: "/admin/citas", icon: "appointments" as const },
    ] : [],
    ...hasAdminAccess(profile, sectionAccess.users) ? [{ label: "Usuarios y roles", href: "/admin/usuarios", icon: "users" as const }] : [],
    { label: "Buscar vehículo", href: "/admin/vehiculos", icon: "search" },
    ...hasAdminAccess(profile, sectionAccess.reports) ? [{ label: "Reportes y alertas", href: "/admin/reportes", icon: "reports" as const }] : [],
    ...hasAdminAccess(profile, sectionAccess.audit) ? [{ label: "Auditoría", href: "/admin/auditoria", icon: "audit" as const }] : [],
    ...hasAdminAccess(profile, sectionAccess.rules)
      ? [{ label: "Reglas de inspección", href: "/admin/reglas", icon: "rules" as const }] : [],
  ];

  const sidebarHeader = (
    <div className="flex items-center gap-3">
      <Image src="/brand/isotipo.jpg" alt="" width={36} height={36} className="size-9 rounded-control border border-border-soft object-cover" />
      <div className="min-w-0">
        <p className="text-sm font-bold tracking-tight text-primary">AutoCheck</p>
        <p className="truncate text-xs text-muted">{portalSubtitles[role]}</p>
      </div>
    </div>
  );

  const sidebarAction = role === "Ciudadano"
    ? <ActionLink href="/ciudadano/citas/nueva" className="w-full"><Plus aria-hidden className="size-4" /> Nueva cita</ActionLink>
    : role === "Administrador" && hasAdminAccess(profile, sectionAccess.centers) && profile.centroId === null
      ? <ActionLink href="/admin/centros/nuevo" className="w-full"><Plus aria-hidden className="size-4" /> Nuevo centro</ActionLink>
      : null;

  return (
    <AppShell
      sidebar={<PortalNav items={items} header={sidebarHeader} action={sidebarAction} />}
      topbar={
        <Topbar actions={<SessionControls profile={profile} />}>
          <Link href={role === "Ciudadano" ? "/ciudadano" : role === "Inspector" ? "/inspector" : "/admin"} className="flex items-center gap-2.5 text-primary no-underline">
            <Image src="/brand/isotipo.jpg" alt="" width={32} height={32} className="size-8 rounded-control border border-border-soft object-cover" />
            <span className="text-lg font-bold tracking-tight">AutoCheck</span>
          </Link>
          <span className="hidden rounded-full bg-surface-soft px-2.5 py-0.5 text-xs font-semibold text-brand-primary sm:inline-flex">
            ITV Dominicana
          </span>
        </Topbar>
      }>
      {children}
    </AppShell>
  );
}

export function ProtectedLayout({ role, children }: { role: Rol; children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingSkeleton label="Validando sesión…" />}>
      <RoleLayout role={role}>{children}</RoleLayout>
    </Suspense>
  );
}

async function RolePage({ role, title }: { role: Rol; title: string }) {
  const profile = await requireRole(role);
  return profile ? <PageHeader title={title} /> : null;
}

export function ProtectedPage({ role, title }: { role: Rol; title: string }) {
  return <Suspense><RolePage role={role} title={title} /></Suspense>;
}
