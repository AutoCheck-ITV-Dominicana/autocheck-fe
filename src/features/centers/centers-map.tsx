"use client";

import type { PublicCenterItem } from "./geo";

type CentersMapProps = {
  centers: PublicCenterItem[];
  selectedCenter: PublicCenterItem | null;
};

const DR_FALLBACK = { lat: 18.4804, lng: -69.9296, zoom: 8 };

export function buildGoogleMapsEmbedUrl(center: PublicCenterItem | null, filteredCount: number): string {
  const lat = center ? center.lat : DR_FALLBACK.lat;
  const lng = center ? center.lng : DR_FALLBACK.lng;
  const zoom = center ? (filteredCount === 1 ? 15 : 14) : DR_FALLBACK.zoom;
  const params = new URLSearchParams({
    q: `${lat},${lng}`,
    ll: `${lat},${lng}`,
    z: String(zoom),
    hl: "es",
    output: "embed",
  });
  return `https://maps.google.com/maps?${params.toString()}`;
}

export function CentersMap({ centers, selectedCenter }: CentersMapProps) {
  const focusCenter = selectedCenter ?? centers[0] ?? null;
  const embedUrl = buildGoogleMapsEmbedUrl(focusCenter, centers.length);
  const title = focusCenter
    ? `Mapa de Google Maps para ${focusCenter.nombre}`
    : "Mapa de Google Maps de centros autorizados en República Dominicana";

  return (
    <div
      role="region"
      aria-label="Mapa de centros de inspección autorizados"
      className="blueprint-grid relative h-full min-h-[440px] w-full lg:min-h-[500px]"
    >
      <iframe
        key={embedUrl}
        title={title}
        src={embedUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="h-full min-h-[440px] w-full border-0 lg:min-h-[500px]"
      />
    </div>
  );
}
