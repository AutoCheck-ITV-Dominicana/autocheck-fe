import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight, Award, CalendarDays, CarFront, CheckCircle2,
  ShieldCheck, UserPlus,
} from "lucide-react";
import { ActionLink } from "@/components/ui/controls";
import { AcademicDisclaimerBanner, Card, SkipToContent } from "@/components/ui/layout";
import { PublicNav } from "@/components/ui/public-nav";
import { CentersExplorer } from "@/features/centers/centers-explorer";

const steps = [
  { label: "1. Crea tu cuenta", detail: "Registra tus datos de acceso y agrega tu vehículo de forma segura.", icon: UserPlus, active: true },
  { label: "2. Agenda tu cita", detail: "Elige un centro autorizado, una fecha y un horario disponible.", icon: CalendarDays, active: false },
  { label: "3. Realiza la inspección", detail: "Presenta el vehículo en la rampa para la evaluación estandarizada.", icon: CarFront, active: false },
  { label: "4. Obtén el certificado", detail: "Si apruebas, descarga tu certificado digital con QR verificable al instante.", icon: Award, active: false },
];

export default function Home() {
  return (
    <>
      <SkipToContent />
      <header className="sticky top-0 z-30 border-b border-border-soft bg-surface-elevated/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 xl:px-8">
          <Link href="/" className="flex items-center gap-3 text-primary no-underline">
            <Image src="/brand/isotipo.jpg" alt="" width={40} height={40} className="size-10 rounded-control border border-border-soft object-cover" />
            <span className="grid leading-tight">
              <strong className="text-lg font-bold tracking-tight">AutoCheck</strong>
              <span className="text-xs font-semibold text-brand-primary">ITV Dominicana</span>
            </span>
          </Link>
          <PublicNav />
          <div className="flex items-center gap-2.5">
            <ActionLink secondary href="/login" className="min-h-10 px-3.5 text-sm">Iniciar sesión</ActionLink>
            <ActionLink href="/registro" className="min-h-10 px-3.5 text-sm">Registrarme</ActionLink>
          </div>
        </div>
      </header>

      <main id="contenido" tabIndex={-1}>
        <section className="blueprint-grid relative overflow-hidden border-b border-border-soft bg-surface py-12 md:py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 md:grid-cols-2 xl:px-8">
            <div className="space-y-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-surface-soft px-3.5 py-1 text-xs font-semibold text-brand-primary">
                <ShieldCheck aria-hidden className="size-3.5" /> Portal de Inspección Técnica Vehicular
              </span>
              <h1 className="text-4xl leading-tight font-bold tracking-tight text-primary sm:text-5xl">
                <span className="sr-only">AutoCheck · </span>Gestiona tu <span className="text-brand-primary">inspección vehicular</span>
              </h1>
              <p className="max-w-lg text-base leading-relaxed text-muted sm:text-lg">
                Seguro, eficiente y transparente. Agenda citas en línea, consulta el veredicto de tu inspección y verifica certificados digitales al instante.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <ActionLink href="/login">Agendar inspección <ArrowRight className="size-4" aria-hidden /></ActionLink>
                <ActionLink secondary href="/verificar">Verificar certificado</ActionLink>
              </div>
            </div>

            <div className="relative">
              <div className="overflow-hidden rounded-panel border border-border-soft bg-surface-elevated p-2 shadow-panel">
                <Image src="/inspection-center.jpg" width={512} height={279}
                  alt="Vehículo sobre la rampa de un centro moderno de inspección" preload
                  sizes="(max-width: 767px) 100vw, 50vw"
                  className="h-auto w-full rounded-control object-cover" />
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-panel border border-border-soft bg-surface-elevated p-4 shadow-panel md:absolute md:-bottom-6 md:-left-6 md:mt-0">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-soft text-brand-primary">
                  <CheckCircle2 aria-hidden className="size-6" />
                </span>
                <div>
                  <p className="text-xl font-bold tracking-tight text-primary">1.2M+</p>
                  <p className="text-xs font-medium text-muted">Inspecciones gestionadas</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6 xl:px-8">
          <AcademicDisclaimerBanner />

          <section aria-labelledby="proceso" className="space-y-8 rounded-panel border border-border-soft bg-surface-elevated p-6 shadow-panel sm:p-10">
            <div className="mx-auto max-w-2xl text-center">
              <h2 id="proceso" className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">Proceso simplificado</h2>
              <p className="mt-2 text-sm text-muted sm:text-base">Completa tu inspección técnica vehicular obligatoria en cuatro simples pasos.</p>
            </div>
            <div className="relative">
              <div aria-hidden="true" className="absolute top-1/2 right-0 left-0 hidden h-0.5 -translate-y-1/2 bg-border-soft lg:block">
                <div className="relative h-full w-1/4 bg-brand-accent">
                  <span className="absolute top-1/2 right-0 size-2 -translate-y-1/2 rounded-full bg-brand-accent" />
                </div>
              </div>
              <ol className="relative z-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {steps.map(({ label, detail, icon: Icon, active }) => (
                  <li key={label}>
                    <Card className="flex h-full flex-col items-center space-y-3 text-center transition-colors hover:border-brand-primary">
                      <span className={active
                        ? "grid size-14 place-items-center rounded-full bg-brand-primary text-on-brand shadow-panel"
                        : "grid size-14 place-items-center rounded-full border border-border-soft bg-surface-soft text-brand-primary"}>
                        <Icon aria-hidden className="size-6" />
                      </span>
                      <h3 className="text-base font-bold text-primary">{label}</h3>
                      <p className="text-sm text-muted">{detail}</p>
                    </Card>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <CentersExplorer />

          <Card id="preguntas" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-primary">Preguntas frecuentes</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <details className="rounded-control border border-border-soft bg-surface-soft/40 p-4">
                <summary className="cursor-pointer font-semibold text-primary">¿Qué necesito para agendar?</summary>
                <p className="mt-2 text-sm text-muted">Una cuenta ciudadana activa, tu cédula registrada y un vehículo guardado en tu perfil.</p>
              </details>
              <details className="rounded-control border border-border-soft bg-surface-soft/40 p-4">
                <summary className="cursor-pointer font-semibold text-primary">¿Cómo verifico un certificado?</summary>
                <p className="mt-2 text-sm text-muted">Escanea el código QR del PDF emitido o pega el enlace en la página de verificación pública.</p>
              </details>
            </div>
          </Card>
        </div>
      </main>

      <footer id="contacto" className="scroll-mt-24 border-t-4 border-brand-primary bg-primary px-4 py-12 text-on-brand sm:px-6 xl:px-8">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <div className="flex items-center gap-3">
                <Image src="/brand/isotipo.jpg" alt="" width={36} height={36} className="size-9 rounded-control object-cover" />
                <strong className="text-lg font-bold">AutoCheck · ITV Dominicana</strong>
              </div>
              <p className="max-w-sm text-sm text-brand-tint">
                Plataforma digital académica para la gestión de inspecciones técnicas vehiculares, reservas por rampa y verificación de certificados.
              </p>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-bold tracking-wider uppercase">Accesos rápidos</h3>
              <ul className="space-y-2 text-sm">
                <li><Link href="/login" className="text-brand-tint hover:text-on-brand">Portal de citas</Link></li>
                <li><Link href="/verificar" className="text-brand-tint hover:text-on-brand">Consulta pública QR</Link></li>
                <li><Link href="#centros" className="text-brand-tint hover:text-on-brand">Encontrar un centro</Link></li>
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-bold tracking-wider uppercase">Soporte</h3>
              <ul className="space-y-2 text-sm">
                <li><Link href="#preguntas" className="text-brand-tint hover:text-on-brand">Preguntas frecuentes</Link></li>
                <li><Link href="/registro" className="text-brand-tint hover:text-on-brand">Crear cuenta</Link></li>
                <li className="text-brand-tint">soporte@autocheck.gob.do</li>
              </ul>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-brand-primary/40 pt-6 text-xs text-brand-tint">
            <span>AutoCheck · ITV Dominicana · Prototipo académico</span>
            <span>Sin validez legal ni oficial ante INTRANT</span>
          </div>
        </div>
      </footer>
    </>
  );
}
