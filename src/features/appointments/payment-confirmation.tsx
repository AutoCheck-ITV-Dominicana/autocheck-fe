"use client";

import { CreditCard } from "lucide-react";
import { Button, LabeledControl, Select } from "@/components/ui/controls";
import { AlertBanner, LoadingSkeleton } from "@/components/ui/feedback";
import { newDraft } from "@/features/payments/draft";
import { paymentScenario, type StartCommand } from "@/features/payments/contract";
import { usePaymentDraft } from "@/features/payments/use-payment-draft";

export function PaymentConfirmation({ actor, selection }: {
  actor: string;
  selection: Omit<StartCommand["body"], "escenario">;
}) {
  const { draft, ready, submitting, message, send } = usePaymentDraft(actor);
  if (!ready) return <LoadingSkeleton label="Consultando el intento de pago." />;
  return <div className="space-y-4">
    {message && <AlertBanner variant="error">{message}</AlertBanner>}
    {draft ? <div className="space-y-3 rounded-control border border-border-soft bg-surface-soft/50 p-4">
      <p className="text-sm font-medium text-primary">Tienes un intento de pago por consultar. Se conservarán los datos del envío original.</p>
      <Button size="touch" className="w-full" disabled={submitting} onClick={() => void send(draft)}>
        {draft.intentoId ? "Consultar pago" : "Reintentar el mismo envío"}
      </Button>
    </div> : <form method="post" className="space-y-4" onSubmit={event => {
      event.preventDefault();
      const scenario = paymentScenario.safeParse(new FormData(event.currentTarget).get("escenario"));
      if (scenario.success) void send(newDraft({ ...selection, escenario: scenario.data }));
    }}>
      <fieldset disabled={submitting} className="space-y-4">
        <div className="rounded-control border border-brand-primary bg-surface-soft/40 p-3.5 text-xs text-muted">
          <p className="flex items-center gap-2 font-semibold text-primary">
            <CreditCard className="size-4 text-brand-primary" aria-hidden /> Pago sandbox académico
          </p>
          <p className="mt-1">No se solicitan ni almacenan datos reales de tarjeta.</p>
        </div>
        <LabeledControl label="Escenario de prueba">
          <Select name="escenario" defaultValue="APROBADO">
            <option value="APROBADO">Aprobar pago</option>
            <option value="RECHAZADO">Rechazar pago</option>
            <option value="ERROR">Simular error</option>
          </Select>
        </LabeledControl>
        <Button size="touch" type="submit" className="w-full">Simular pago</Button>
      </fieldset>
    </form>}
  </div>;
}
