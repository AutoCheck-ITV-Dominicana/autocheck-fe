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
};

type GeoAnchor = {
  keywords: readonly string[];
  provincia: string;
  municipio: string;
  lat: number;
  lng: number;
};

const DEFAULT_COORDS = { lat: 18.4861, lng: -69.9312 } as const;

const GEO_ANCHORS: readonly GeoAnchor[] = [
  {
    keywords: ["distrito nacional", "kennedy", "churchill"],
    provincia: "Distrito Nacional",
    municipio: "Santo Domingo de Guzmán",
    lat: 18.4804,
    lng: -69.9296,
  },
  {
    keywords: ["santo domingo este", "megacentro", "san vicente"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Este",
    lat: 18.5008,
    lng: -69.8559,
  },
  {
    keywords: ["santo domingo norte", "villa mella"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Norte",
    lat: 18.5453,
    lng: -69.9031,
  },
  {
    keywords: ["santo domingo oeste", "herrera"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo Oeste",
    lat: 18.4846,
    lng: -69.9889,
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
    lat: 18.4273,
    lng: -68.9728,
  },
  {
    keywords: ["san cristobal", "6 de noviembre"],
    provincia: "San Cristóbal",
    municipio: "San Cristóbal",
    lat: 18.4167,
    lng: -70.1,
  },
  {
    keywords: ["puerto plata", "luperon", "tavarez justo"],
    provincia: "Puerto Plata",
    municipio: "San Felipe de Puerto Plata",
    lat: 19.7897,
    lng: -70.6889,
  },
  {
    keywords: ["punta cana", "bavaro", "higuey", "altagracia"],
    provincia: "La Altagracia",
    municipio: "Higüey / Bávaro",
    lat: 18.6167,
    lng: -68.7078,
  },
  {
    keywords: ["la vega"],
    provincia: "La Vega",
    municipio: "Concepción de La Vega",
    lat: 19.2221,
    lng: -70.5296,
  },
  {
    keywords: ["san pedro", "macoris"],
    provincia: "San Pedro de Macorís",
    municipio: "San Pedro de Macorís",
    lat: 18.4539,
    lng: -69.3086,
  },
  {
    keywords: ["santo domingo"],
    provincia: "Santo Domingo",
    municipio: "Santo Domingo",
    lat: DEFAULT_COORDS.lat,
    lng: DEFAULT_COORDS.lng,
  },
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase();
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
    lat: match?.lat ?? DEFAULT_COORDS.lat,
    lng: match?.lng ?? DEFAULT_COORDS.lng,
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
