import Image from "next/image";
import Link from "next/link";
import { AppShell, Card } from "@/components/ui/layout";
import type { ReactNode } from "react";

export default function IdentityLayout({ children }: { children: ReactNode }) {
  return <div className="blueprint-dots min-h-screen bg-surface">
    <AppShell>
      <div className="mx-auto w-full max-w-md space-y-6 py-4">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="group flex flex-col items-center gap-2 no-underline">
            <Image src="/brand/isotipo.jpg" alt="AutoCheck" width={72} height={72}
              className="size-18 rounded-full border border-border-soft bg-surface-elevated object-cover shadow-panel" />
            <span className="text-2xl font-bold tracking-tight text-primary">AutoCheck</span>
          </Link>
          <p className="mt-1 text-sm font-medium text-muted">Portal de Acceso · ITV Dominicana</p>
        </div>

        <Card className="space-y-5 p-6 sm:p-8">{children}</Card>

        <footer className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
          <Link href="/verificar" className="text-muted hover:text-brand-primary">Verificar certificado</Link>
          <span aria-hidden="true">•</span>
          <Link href="/recuperacion" className="text-muted hover:text-brand-primary">Recuperar acceso</Link>
          <span aria-hidden="true">•</span>
          <Link href="/" className="text-muted hover:text-brand-primary">Inicio</Link>
        </footer>
      </div>
    </AppShell>
  </div>;
}
