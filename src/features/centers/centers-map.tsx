"use client";

import { enrichPublicCenter, type PublicCenterItem } from "./geo";

export type GeoPoint = { lat: number; lng: number };

function resolveCoords(center: PublicCenterItem): GeoPoint {
  if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
    return { lat: center.lat, lng: center.lng };
  }
  const enriched = enrichPublicCenter(center);
  return { lat: enriched.lat, lng: enriched.lng };
}

function addressQuery(center: PublicCenterItem): string {
  return `${center.direccion}, República Dominicana`;
}

export function googleMapsLink(center: PublicCenterItem) {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: addressQuery(center) })}`;
}

export function googleMapsDirectionsLink(origin: GeoPoint, center: PublicCenterItem) {
  const { lat, lng } = resolveCoords(center);
  return `https://www.google.com/maps/dir/?${new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: `${lat},${lng}`,
    travelmode: "driving",
  })}`;
}

export function buildGoogleMapsEmbedUrl(
  center: PublicCenterItem | null,
  origin?: GeoPoint | null,
): string {
  if (!center) {
    if (origin) {
      const coords = `${origin.lat},${origin.lng}`;
      const params = new URLSearchParams({ q: coords, ll: coords, z: "13", hl: "es", output: "embed" });
      return `https://maps.google.com/maps?${params.toString()}`;
    }
    const params = new URLSearchParams({
      q: "República Dominicana",
      z: "8",
      hl: "es",
      output: "embed",
    });
    return `https://maps.google.com/maps?${params.toString()}`;
  }

  const { lat, lng } = resolveCoords(center);
  const destination = `${lat},${lng}`;
  if (origin) {
    const params = new URLSearchParams({
      saddr: `${origin.lat},${origin.lng}`,
      daddr: destination,
      hl: "es",
      output: "embed",
    });
    return `https://maps.google.com/maps?${params.toString()}`;
  }

  const params = new URLSearchParams({
    q: destination,
    ll: destination,
    z: "15",
    hl: "es",
    output: "embed",
  });
  return `https://maps.google.com/maps?${params.toString()}`;
}

export function CentersMap({
  selectedCenter,
  origin = null,
}: {
  selectedCenter: PublicCenterItem | null;
  origin?: GeoPoint | null;
}) {
  const embedUrl = buildGoogleMapsEmbedUrl(selectedCenter, origin);
  const title = selectedCenter
    ? origin
      ? `Ruta en Google Maps hacia ${selectedCenter.nombre}`
      : `Mapa de Google Maps para ${selectedCenter.nombre}`
    : origin
      ? "Mapa de Google Maps con tu ubicación actual"
      : "Mapa de Google Maps de República Dominicana";

  return (
    <div
      role="region"
      aria-label="Mapa de centros de inspección autorizados"
      className="blueprint-grid relative w-full"
    >
      <iframe
        key={embedUrl}
        title={title}
        src={embedUrl}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        allowFullScreen
        className="h-full min-h-[440px] w-full border-0 lg:min-h-[520px]"
      />
    </div>
  );
}
