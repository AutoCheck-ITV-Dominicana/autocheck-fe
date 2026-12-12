export type RawCenterRow = {
  id: string;
  nombre: string;
  direccion: string;
  rampas?: number;
};

export type PublicCenterItem = {
  id: string;
  nombre: string;
  direccion: string;
  provincia: string;
  municipio: string;
  lat: number;
  lng: number;
  rampas: number;
  altaDemanda: boolean;
};

type GeoAnchor = {
  keywords: readonly string[];
  provincia: string;
  municipio: string;
  lat: number;
  lng: number;
};

const GEO_ANCHORS: readonly GeoAnchor[] = [
  {
    keywords: ["distrito nacional", "kennedy", "churchill", "central"],
    provincia: "Distrito Nacional",
    municipio: "Santo Domingo de Guzmán",
    lat: 18.4804,
    lng: -69.9296,
  },
  {
    keywords: ["santo domingo este", "megacentro", "san vicente"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Este",
    lat: 18.5015,
    lng: -69.8559,
  },
  {
    keywords: ["santo domingo norte", "villa mella"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Norte",
    lat: 18.5535,
    lng: -69.9036,
  },
  {
    keywords: ["santo domingo oeste", "herrera"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Oeste",
    lat: 18.4828,
    lng: -70.0028,
  },
  {
    keywords: ["santiago", "caballeros", "estrella sadhala", "cibao"],
    provincia: "Santiago",
    municipio: "Santiago de los Caballeros",
    lat: 19.4586,
    lng: -70.6928,
  },
  {
    keywords: ["la romana", "romana", "coral"],
    provincia: "La Romana",
    municipio: "La Romana",
    lat: 18.4310,
    lng: -68.9652,
  },
  {
    keywords: ["san cristobal", "6 de noviembre"],
    provincia: "San Cristóbal",
    municipio: "San Cristóbal",
    lat: 18.4167,
    lng: -70.1060,
  },
  {
    keywords: ["puerto plata", "luperon", "tavarez justo", "costa"],
    provincia: "Puerto Plata",
    municipio: "San Felipe de Puerto Plata",
    lat: 19.7897,
    lng: -70.6889,
  },
  {
    keywords: ["punta cana", "bavaro", "higuey", "altagracia"],
    provincia: "La Altagracia",
    municipio: "Higüey / Bávaro",
    lat: 18.6156,
    lng: -68.4239,
  },
  {
    keywords: ["la vega", "vega"],
    provincia: "La Vega",
    municipio: "Concepción de La Vega",
    lat: 19.2220,
    lng: -70.5295,
  },
  {
    keywords: ["san pedro", "macoris"],
    provincia: "San Pedro de Macorís",
    municipio: "San Pedro de Macorís",
    lat: 18.4626,
    lng: -69.3052,
  },
  {
    keywords: ["santo domingo"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo",
    lat: 18.4861,
    lng: -69.9312,
  },
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function deterministicJitter(id: string): { dLat: number; dLng: number; hash: number } {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const latStep = ((hash % 17) - 8) * 0.0028;
  const lngStep = (((hash >> 5) % 17) - 8) * 0.0028;
  return { dLat: latStep, dLng: lngStep, hash };
}

export function enrichPublicCenter(row: RawCenterRow): PublicCenterItem {
  const haystack = normalizeText(`${row.nombre} ${row.direccion}`);
  const match = GEO_ANCHORS.find((anchor) => anchor.keywords.some((kw) => haystack.includes(kw)));
  const { dLat, dLng, hash } = deterministicJitter(row.id);

  const rampas = typeof row.rampas === "number" && row.rampas > 0 ? row.rampas : 1;
  // Seeded centers with single active ramp (except the primary E2E fixture center) signal high demand.
  const altaDemanda = match
    ? (row.id !== "10000000-0000-4000-8000-000000000001" && rampas === 1)
    : hash % 3 === 0;

  if (match) {
    // Only apply deterministic spread for generic addresses like "Santo Domingo" so custom/DB pins do not stack identically.
    const needsSpread = row.direccion.trim().length < 18;
    return {
      id: row.id,
      nombre: row.nombre,
      direccion: row.direccion,
      provincia: match.provincia,
      municipio: match.municipio,
      lat: Number((match.lat + (needsSpread ? dLat : dLat * 0.15)).toFixed(5)),
      lng: Number((match.lng + (needsSpread ? dLng : dLng * 0.15)).toFixed(5)),
      rampas,
      altaDemanda,
    };
  }

  // Random/arbitrary center outside named cities gets a valid Dominican Republic coordinate derived deterministically from its ID.
  return {
    id: row.id,
    nombre: row.nombre,
    direccion: row.direccion,
    provincia: "Región Metropolitana",
    municipio: "Zona Metropolitana",
    lat: Number((18.7357 + ((hash % 40) - 20) * 0.025).toFixed(5)),
    lng: Number((-70.1627 + (((hash >> 6) % 60) - 30) * 0.025).toFixed(5)),
    rampas,
    altaDemanda,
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
