"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, CreditCard, XCircle } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/controls";
import { CountdownTimer } from "@/components/ui/countdown-timer";
import { AlertBanner } from "@/components/ui/feedback";
import { Card } from "@/components/ui/layout";
import { Stepper } from "@/components/ui/stepper";
import { dominicanDateTime } from "@/shared/dates/dominican";
import type { Cita, Pago } from "@/shared/api/contract.generated";
import { CitizenRequestError, citizenRequest } from "./client";
import { clearDraft } from "./draft";

const titles = { APROBADO: "Pago aprobado", RECHAZADO: "Pago rechazado" } as const;

const labels: Record<Pago["estado"], string> = {
  PENDIENTE: "Esperando el resultado del pago",
  APROBADO: "Pago aprobado",
  RECHAZADO: "Pago rechazado. Elige otro horario.",
  ERROR: "El pago simulado falló. Elige otro horario.",
  VENCIDO: "La retención venció. Elige otro horario.",
  ABANDONADO: "La retención fue liberada.",
  REVERTIDO: "El pago simulado fue revertido. Elige otro horario.",
};

type Reconciliation = "read" | "expire" | "abandon";

export function PaymentStatus({ actor, initial }: { actor: string; initial: Pago }) {
  const router = useRouter();
  const [payment, setPayment] = useState(initial);
  const [appointment, setAppointment] = useState<Cita>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const [poll, setPoll] = useState(initial.estado === "PENDIENTE");
  const [deadlinePassed, setDeadlinePassed] = useState(false);
  const request = useRef<{ controller: AbortController; action: Reconciliation } | undefined>(undefined);
  const expires = Date.parse(payment.expiraUtc);

  useEffect(() => () => { request.current?.controller.abort(); }, []);

  async function reconcile(action: Reconciliation = "read") {
    if (request.current) {
      if (action === "read" || request.current.action === "abandon") return;
      request.current.controller.abort();
    }
    const abandon = action === "abandon";
    const controller = new AbortController();
    request.current = { controller, action };
    setBusy(true);
    setAbandoning(abandon);
    setMessage("");
    try {
      if (abandon) {
        try {
          await citizenRequest({ action: "abandon", id: payment.retencionId }, controller.signal);
        } catch (error) {
          if (!(error instanceof CitizenRequestError) || error.problem?.codigo !== "CITA_CONFIRMADA") throw error;
        }
      }
      const result = await citizenRequest({ action: "payment", id: payment.intentoId }, controller.signal);
      if (controller.signal.aborted) return;
      setPayment(result);
      if (result.estado !== "PENDIENTE") {
        setPoll(false);
        clearDraft(actor, { intentoId: result.intentoId });
      } else {
        setPoll(Date.now() < Date.parse(result.expiraUtc));
      }
      if (result.estado === "APROBADO" && result.citaId) {
        const detail = await citizenRequest({ action: "appointment", id: result.citaId }, controller.signal);
        if (!controller.signal.aborted) setAppointment(detail);
      } else {
        setAppointment(undefined);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof CitizenRequestError && error.status === 401) {
        router.replace("/login?renovar=1");
        return;
      }
      if (abandon || Date.now() >= expires || error instanceof CitizenRequestError && error.status < 500) setPoll(false);
      setMessage(abandon ? "No se pudo confirmar el abandono. Consulta el estado antes de volver a intentarlo."
        : "No se pudo consultar el estado. Vuelve a intentarlo.");
    } finally {
      if (request.current?.controller === controller) {
        request.current = undefined;
        setBusy(false);
        setAbandoning(false);
      }
    }
  }

  const read = useEffectEvent((action: Reconciliation = "read") => { void reconcile(action); });
  useEffect(() => {
    if (initial.estado === "APROBADO") {
      const timer = setTimeout(() => read(), 0);
      return () => clearTimeout(timer);
    }
    if (initial.estado !== "PENDIENTE") clearDraft(actor, { intentoId: initial.intentoId });
  }, [actor, initial.estado, initial.intentoId]);

  useEffect(() => {
    if (!poll) return;
    const interval = setInterval(() => { if (Date.now() < expires) read(); }, 2000);
    const expiration = setTimeout(() => {
      setDeadlinePassed(true);
      read("expire");
    }, Math.max(0, expires - Date.now()));
    return () => { clearInterval(interval); clearTimeout(expiration); };
  }, [expires, poll]);

  const pending = payment.estado === "PENDIENTE";
  const approved = payment.estado === "APROBADO";
  const amount = new Intl.NumberFormat("es-DO", { style: "currency", currency: payment.moneda }).format(payment.monto);
  const stepIndex = pending ? 1 : approved ? 3 : 2;

  return <div className="mx-auto max-w-3xl space-y-5">
    <Card>
      <Stepper label="Flujo de pago" steps={["Resumen", "Pago simulado", "Confirmación"]} current={stepIndex} />
    </Card>
    <Card className="space-y-5 p-6 sm:p-8">
      <div className="flex flex-col items-center space-y-2 text-center">
        <span className={approved
          ? "grid size-14 place-items-center rounded-full bg-status-approved-bg text-status-approved"
          : pending
            ? "grid size-14 place-items-center rounded-full bg-surface-soft text-brand-primary"
            : "grid size-14 place-items-center rounded-full bg-status-rejected-bg text-status-rejected"}>
          {approved ? <CheckCircle2 aria-hidden className="size-7" /> : pending ? <Clock3 aria-hidden className="size-7" /> : <XCircle aria-hidden className="size-7" />}
        </span>
        {(payment.estado === "APROBADO" || payment.estado === "RECHAZADO") &&
          <h2 className="text-2xl font-bold text-primary">{titles[payment.estado]}</h2>}
      </div>

      <AlertBanner variant="notice">{appointment
        ? appointment.estado === "CONFIRMADA" ? "Cita confirmada" : "El pago se aprobó. Consulta el estado actual de la cita."
        : pending && deadlinePassed ? "Esperando el estado final del pago" : labels[payment.estado]}</AlertBanner>

      <dl className="divide-y divide-border-soft rounded-control border border-border-soft bg-surface-soft/40 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <dt className="flex items-center gap-2 text-sm text-muted"><CreditCard className="size-4" aria-hidden /> Monto simulado</dt>
          <dd className="text-lg font-bold text-brand-primary">{amount}</dd>
        </div>
        {pending && <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <dt className="text-sm text-muted">Tiempo restante de retención</dt>
          <dd className="font-semibold text-primary"><CountdownTimer expiresAtUtc={payment.expiraUtc} /></dd>
        </div>}
        {appointment && <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <dt className="text-sm text-muted">Fecha de la cita</dt>
          <dd className="text-sm font-semibold text-primary">{dominicanDateTime(appointment.inicioUtc)}</dd>
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <dt className="text-sm text-muted">Referencia de intento</dt>
          <dd className="font-mono text-xs text-muted">{payment.intentoId}</dd>
        </div>
      </dl>

      {message && <AlertBanner variant="error">{message}</AlertBanner>}

      <div className="flex flex-wrap gap-2.5 pt-2">
        {appointment ? <ButtonLink href={"/ciudadano/citas/" + appointment.id}>Ver cita</ButtonLink>
          : <Button variant="secondary" disabled={busy} onClick={() => void reconcile()}>Consultar estado</Button>}
        {pending && <Button variant="danger" disabled={abandoning} onClick={() => void reconcile("abandon")}>Abandonar retención</Button>}
        {!pending && payment.estado !== "APROBADO" && <ButtonLink href="/ciudadano/citas/nueva">Seleccionar otro horario</ButtonLink>}
        <ButtonLink href="/ciudadano/citas">Mis citas</ButtonLink>
      </div>
    </Card>
  </div>;
}
