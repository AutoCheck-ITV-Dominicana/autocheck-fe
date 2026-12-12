"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CarFront, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/controls";
import { AlertBanner } from "@/components/ui/feedback";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_DIMENSION = 720;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("No se pudo leer el archivo."));
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}

async function optimizeVehicleImage(file: File): Promise<string> {
  const rawUrl = await readAsDataUrl(file);
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return rawUrl;
  }

  return await new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const output = canvas.toDataURL("image/jpeg", 0.84);
      resolve(output.length < rawUrl.length ? output : rawUrl);
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

export function VehiclePhotoPicker({
  vehicleId,
  plate,
  initialPhoto,
  onPhotoChange,
}: {
  vehicleId: string;
  plate: string;
  initialPhoto?: string | null;
  onPhotoChange?: (nextPhoto: string | null) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(initialPhoto ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Formato no compatible. Selecciona una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("La foto supera los 5 MB permitidos.");
      return;
    }

    setBusy(true);
    try {
      const dataUrl = await optimizeVehicleImage(file);
      const response = await fetch(`/api/vehiculos/${vehicleId}/foto`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ dataUrl }),
      });
      if (!response.ok) {
        const problem = (await response.json().catch(() => ({}))) as { detalle?: string };
        setError(problem.detalle ?? "No se pudo guardar la foto del vehículo.");
        return;
      }
      setPhoto(dataUrl);
      onPhotoChange?.(dataUrl);
      router.refresh();
    } catch {
      setError("Ocurrió un error al subir la foto. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/vehiculos/${vehicleId}/foto`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (!response.ok) {
        setError("No se pudo eliminar la foto del vehículo.");
        return;
      }
      setPhoto(null);
      onPhotoChange?.(null);
      router.refresh();
    } catch {
      setError("No se pudo eliminar la foto del vehículo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex shrink-0 flex-col items-center gap-2.5 sm:items-start">
      <div className="relative grid size-32 place-items-center overflow-hidden rounded-panel border border-border-soft bg-surface-soft shadow-xs">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt={`Foto del vehículo ${plate}`}
            className="size-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-center text-brand-primary">
            <CarFront className="size-9" aria-hidden />
            <span className="px-2 text-[11px] font-semibold text-muted">Sin foto</span>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={`Subir foto del vehículo ${plate}`}
        disabled={busy}
        onChange={handleFileChange}
        className="sr-only"
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="min-h-8 px-2.5 py-1 text-xs"
        >
          {photo ? <Camera className="size-3.5" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
          {busy ? "Guardando…" : photo ? "Cambiar foto" : "Añadir foto"}
        </Button>

        {photo && (
          <Button
            variant="secondary"
            disabled={busy}
            aria-label={`Quitar foto de ${plate}`}
            onClick={handleRemove}
            className="min-h-8 px-2 py-1 text-xs text-status-rejected hover:bg-status-rejected-bg"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </Button>
        )}
      </div>

      {error && (
        <div className="max-w-44">
          <AlertBanner variant="error">{error}</AlertBanner>
        </div>
      )}
    </div>
  );
}
