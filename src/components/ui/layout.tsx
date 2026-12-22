import Link from "next/link";
import {
  BarChart3, Building2, CalendarDays, CarFront, ClipboardCheck,
  FileBadge2, HelpCircle, LayoutDashboard, Plus, Search, ShieldCheck, Sliders, UserRound, UsersRound,
} from "lucide-react";
import { Suspense, type ComponentProps, type ReactNode } from "react";
import { cn } from "./classes";
import { ActionLink } from "./controls";
import { LoadingSkeleton } from "./feedback";

export function PortalPage({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingSkeleton label="Cargando pantalla…" />}>{children}</Suspense>;
}

export function AcademicDisclaimerBanner() {
  return <p className="rounded-control border border-border-soft border-s-2 border-s-brand-indicator bg-surface-soft px-3.5 py-2 text-xs font-medium text-muted">
    AutoCheck es un prototipo académico sin validez legal ni oficial ante INTRANT.
  </p>;
}

export function SkipToContent() {
  return <a href="#contenido" className="sr-only focus:not-sr-only">Ir al contenido principal</a>;
}

export function AppShell({ sidebar, topbar, children, academicNotice = true }: {
  sidebar?: ReactNode; topbar?: ReactNode; children: ReactNode; academicNotice?: boolean;
}) {
  return <div className={cn(
    "w-full space-y-4 px-4 py-4 sm:px-6 sm:py-6",
    sidebar ? "lg:min-h-screen lg:px-0" : "mx-auto max-w-7xl xl:px-8",
  )}>
    <SkipToContent />
    {topbar}
    {academicNotice && <AcademicDisclaimerBanner />}
    <div className={cn("grid gap-6", sidebar && "lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:pe-6")}>
      {sidebar}
      <main id="contenido" tabIndex={-1} className={cn("min-w-0 space-y-5 wrap-break-word [&>*]:mx-auto", sidebar && "w-full max-w-7xl justify-self-center")}>{children}</main>
    </div>
  </div>;
}

const navIcons = {
  dashboard: LayoutDashboard,
  vehicles: CarFront,
  appointments: CalendarDays,
  history: ClipboardCheck,
  certificates: FileBadge2,
  profile: UserRound,
  support: HelpCircle,
  centers: Building2,
  users: UsersRound,
  search: Search,
  reports: BarChart3,
  audit: ShieldCheck,
  rules: Sliders,
} as const;

export type NavIconKey = keyof typeof navIcons;
export type NavigationItem = { href: string; label: string; current?: boolean; icon?: NavIconKey };
export type NavigationAction = Pick<NavigationItem, "href" | "label">;

export function PortalNavigation({ label, items, horizontal = false, onNavigate, id, className, header, action }: {
  label: string; items: readonly NavigationItem[]; horizontal?: boolean;
  onNavigate?: () => void; id?: string; className?: string;
  header?: ReactNode; action?: NavigationAction;
}) {
  return <nav id={id} aria-label={label} className={cn(
    !horizontal && "rounded-panel border border-border-soft bg-surface-soft p-3",
    className,
  )}>
    {!horizontal && header && <div className="mb-3 border-b border-border-soft px-2 pb-3">{header}</div>}
    {!horizontal && action && <ActionLink href={action.href} onNavigate={onNavigate} className="mb-3 w-full">
      <Plus aria-hidden className="size-4" /> {action.label}
    </ActionLink>}
    <ul className={horizontal ? "flex flex-wrap gap-2 border-b border-border-soft pb-2" : "space-y-1"}>{items.map(({ href, label, current, icon }) => {
      const Icon = icon ? navIcons[icon] : LayoutDashboard;
      return <li key={href}>
        <Link href={href} onNavigate={onNavigate} aria-current={current ? "page" : undefined} className={cn(
          horizontal
            ? "flex min-h-11 items-center gap-2 rounded-control border-b-2 border-transparent px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-soft hover:text-primary"
            : "flex min-h-11 items-center gap-3 rounded-control border-s-4 border-transparent px-4 py-2.5 text-sm font-medium text-primary wrap-anywhere transition-colors hover:bg-brand-tint/60",
          current && (horizontal
            ? "border-brand-indicator bg-surface-soft font-semibold text-brand-primary"
            : "border-brand-indicator bg-surface-elevated font-semibold text-brand-primary-hover"),
        )}>{!horizontal && <Icon aria-hidden="true" className="size-4 shrink-0" />}{label}</Link>
      </li>;
    })}</ul>
  </nav>;
}

export function Topbar({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-soft bg-surface-elevated px-4 py-3 sm:px-6">
    <div className="flex items-center gap-3 font-semibold text-primary">{children}</div>
    {actions}
  </header>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-4">
    <div className="space-y-1">
      <h1 className="text-page-title font-bold tracking-tight text-primary">{title}</h1>
      {description && <p className="text-sm text-muted sm:text-base">{description}</p>}
    </div>
    {actions}
  </header>;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("min-w-0 rounded-panel border border-border-soft bg-surface-elevated p-4 sm:p-6", className)} />;
}

export function Breadcrumb({ items }: { items: readonly NavigationItem[] }) {
  return <nav aria-label="Ruta de navegación">
    <ol className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted sm:text-sm">{items.map(({ href, label }, index) => <li key={href} className="flex items-center gap-2">
      {index > 0 && <span aria-hidden="true" className="text-subtle">›</span>}
      {index === items.length - 1 ? <span aria-current="page" className="font-semibold text-primary">{label}</span> : <Link href={href} className="hover:underline">{label}</Link>}
    </li>)}</ol>
  </nav>;
}
