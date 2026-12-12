"use client";

import type { PublicCenterItem } from "./geo";

function mapsQuery(center: PublicCenterItem | null) {
  return center ? `${center.nombre}, ${center.direccion}, República Dominicana` : "República Dominicana";
}

export function googleMapsLink(center: PublicCenterItem) {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: mapsQuery(center) })}`;
}

export function buildGoogleMapsEmbedUrl(center: PublicCenterItem | null): string {
  const params = new URLSearchParams({
    q: mapsQuery(center),
    z: center ? "15" : "8",
    hl: "es",
    output: "embed",
  });
  return `https://maps.google.com/maps?${params.toString()}`;
}

export function CentersMap({ selectedCenter }: { selectedCenter: PublicCenterItem | null }) {
  const embedUrl = buildGoogleMapsEmbedUrl(selectedCenter);
  const title = selectedCenter
    ? `Mapa de Google Maps para ${selectedCenter.nombre}`
    : "Mapa de Google Maps de República Dominicana";

  return (
    <div
      role="region"
      aria-label="Mapa de centros de inspección autorizados"
      className="blueprint-grid relative w-full"
    >
      <iframe
        title={title}
        src={embedUrl}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        allowFullScreen
        className="h-full min-h-[440px] w-full border-0 lg:min-h-[500px]"
      />
    </div>
  );
}
