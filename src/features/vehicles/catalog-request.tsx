"use client";

import { useState } from "react";
import { Button, Input, LabeledControl, Select } from "@/components/ui/controls";
import { AlertBanner } from "@/components/ui/feedback";
import { unconfirmedChange, type Feedback } from "@/features/citizen/forms";
import type { SolicitudCatalogoInput } from "@/shared/api/contract.generated";

export function RequestCatalogOption({ brandId, send }: {
  brandId: string;
  send(input: SolicitudCatalogoInput): Promise<Feedback>;
}) {
  const [open, setOpen] = useState(false);
  const [tipo, setType] = useState<SolicitudCatalogoInput["tipo"]>("modelos");
  const [nombre, setName] = useState("");
  const [marca, setBrand] = useState("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const needsBrand = tipo === "modelos" && !brandId;
  return <div className="space-y-2">
    <Button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>Solicitar incorporación</Button>
    {open && <div className="space-y-2" onKeyDown={(event) => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault(); }}>
      <LabeledControl label="Opción que falta"><Select value={tipo}
        onChange={(event) => setType(event.target.value === "colores" ? "colores" : "modelos")}>
        <option value="modelos">Modelo</option><option value="colores">Color</option>
      </Select></LabeledControl>
      {needsBrand && <LabeledControl label="Marca que solicitas"><Input maxLength={80} value={marca} onChange={(event) => setBrand(event.target.value)} /></LabeledControl>}
      <LabeledControl label={tipo === "modelos" ? "Nombre del modelo que solicitas" : "Nombre del color que solicitas"}>
        <Input maxLength={80} value={nombre} onChange={(event) => setName(event.target.value)} />
      </LabeledControl>
      <Button type="button" disabled={pending || !nombre.trim() || (needsBrand && !marca.trim())} onClick={async () => {
        setPending(true);
        setFeedback(undefined);
        try {
          setFeedback(await send({
            tipo, nombre, ...(needsBrand ? { marca } : tipo === "modelos" ? { marcaId: brandId } : {}),
          }));
        } catch {
          setFeedback({ kind: "error", message: unconfirmedChange });
        } finally {
          setPending(false);
        }
      }}>{pending ? "Enviando…" : "Enviar solicitud"}</Button>
      {feedback && <AlertBanner variant={feedback.kind}>{feedback.message}</AlertBanner>}
    </div>}
  </div>;
}
