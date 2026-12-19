export type RawCenterRow = {
  id: string;
  nombre: string;
  direccion: string;
  rampas?: number;
  lat?: number | null;
  lng?: number | null;
};

export type PublicCenterItem = {
  id: string;
  nombre: string;
  direccion: string;
  provincia: string;
  municipio: string;
  lat: number | null;
  lng: number | null;
  rampas: number;
};

type GeoAnchor = {
  keywords: readonly string[];
  provincia: string;
  municipio: string;
};

const GEO_ANCHORS: readonly GeoAnchor[] = [
  {
    keywords: ["distrito nacional", "kennedy", "churchill"],
    provincia: "Distrito Nacional",
    municipio: "Santo Domingo de Guzmán",
  },
  {
    keywords: ["santo domingo este", "megacentro", "san vicente"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Este",
  },
  {
    keywords: ["santo domingo norte", "villa mella"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Norte",
  },
  {
    keywords: ["santo domingo oeste", "herrera"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Oeste",
  },
  {
    keywords: ["santiago", "caballeros", "estrella sadhala", "cibao"],
    provincia: "Santiago",
    municipio: "Santiago de los Caballeros",
  },
  {
    keywords: ["la romana", "romana", "coral"],
    provincia: "La Romana",
    municipio: "La Romana",
  },
  {
    keywords: ["san cristobal", "6 de noviembre"],
    provincia: "San Cristóbal",
    municipio: "San Cristóbal",
  },
  {
    keywords: ["puerto plata", "luperon", "tavarez justo"],
    provincia: "Puerto Plata",
    municipio: "San Felipe de Puerto Plata",
  },
  {
    keywords: ["punta cana", "bavaro", "higuey", "altagracia"],
    provincia: "La Altagracia",
    municipio: "Higüey / Bávaro",
  },
  {
    keywords: ["la vega"],
    provincia: "La Vega",
    municipio: "Concepción de La Vega",
  },
  {
    keywords: ["san pedro", "macoris"],
    provincia: "San Pedro de Macorís",
    municipio: "San Pedro de Macorís",
  },
  {
    keywords: ["santo domingo"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo",
  },
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function validCoordinates(point: { lat?: number | null; lng?: number | null }): point is { lat: number; lng: number } {
  return typeof point.lat === "number" && Number.isFinite(point.lat) && Math.abs(point.lat) <= 90
    && typeof point.lng === "number" && Number.isFinite(point.lng) && Math.abs(point.lng) <= 180;
}

export function enrichPublicCenter(row: RawCenterRow): PublicCenterItem {
  const address = normalizeText(row.direccion);
  const match = GEO_ANCHORS.find(anchor => anchor.keywords.some(keyword => address.includes(keyword)));

  return {
    id: row.id,
    nombre: row.nombre,
    direccion: row.direccion,
    provincia: match?.provincia ?? "Sin clasificar",
    municipio: match?.municipio ?? "Sin clasificar",
    lat: validCoordinates(row) ? row.lat : null,
    lng: validCoordinates(row) ? row.lng : null,
    rampas: row.rampas ?? 0,
  };
}

export const FALLBACK_PUBLIC_CENTERS: PublicCenterItem[] = [
  {
    id: "10000000-0000-4000-8000-000000000011",
    nombre: "Santo Domingo Central",
    direccion: "Av. John F. Kennedy #142, Distrito Nacional, Santo Domingo",
    rampas: 2,
  },
  {
    id: "10000000-0000-4000-8000-000000000012",
    nombre: "Santo Domingo Este — Megacentro",
    direccion: "Av. San Vicente de Paúl #88, Santo Domingo Este, Santo Domingo",
    rampas: 2,
  },
  {
    id: "10000000-0000-4000-8000-000000000013",
    nombre: "Santiago Norte — Estrella Sadhalá",
    direccion: "Av. Estrella Sadhalá #210, Santiago de los Caballeros, Santiago",
    rampas: 2,
  },
  {
    id: "10000000-0000-4000-8000-000000000014",
    nombre: "La Romana Este — Circunvalación",
    direccion: "Autopista del Coral Km 4, La Romana, La Romana",
    rampas: 1,
  },
  {
    id: "10000000-0000-4000-8000-000000000015",
    nombre: "San Cristóbal Sur — 6 de Noviembre",
    direccion: "Autopista 6 de Noviembre Km 22, San Cristóbal, San Cristóbal",
    rampas: 2,
  },
  {
    id: "10000000-0000-4000-8000-000000000016",
    nombre: "Puerto Plata Costa — Luperón",
    direccion: "Av. Manolo Tavárez Justo #19, San Felipe de Puerto Plata, Puerto Plata",
    rampas: 1,
  },
].map(enrichPublicCenter);
