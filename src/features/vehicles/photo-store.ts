import "server-only";
import { z } from "zod";
import { getPostgresPool } from "@/shared/db/postgres";

const MAX_DATA_URL_LENGTH = 900_000;

export const vehiclePhotoInput = z.object({
  dataUrl: z
    .string()
    .trim()
    .max(MAX_DATA_URL_LENGTH, "La imagen excede el tamaño máximo permitido (650 KB).")
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Formato de imagen no válido. Usa JPG, PNG o WebP."),
});

const globalForPhotos = globalThis as typeof globalThis & {
  __autocheckVehiclePhotos?: Map<string, string>;
  __autocheckPhotoSchemaReady?: Promise<void>;
};

function memoryStore(): Map<string, string> {
  if (!globalForPhotos.__autocheckVehiclePhotos) {
    globalForPhotos.__autocheckVehiclePhotos = new Map();
  }
  return globalForPhotos.__autocheckVehiclePhotos;
}

async function ensureTable(): Promise<boolean> {
  const pool = getPostgresPool();
  if (!pool) return false;
  try {
    if (!globalForPhotos.__autocheckPhotoSchemaReady) {
      globalForPhotos.__autocheckPhotoSchemaReady = pool
        .query(
          `CREATE TABLE IF NOT EXISTS autocheck."VehiclePhoto" (
            "VehicleId" uuid PRIMARY KEY REFERENCES autocheck."Vehicle"("Id") ON DELETE CASCADE,
            "DataUrl" text NOT NULL,
            "UpdatedAt" timestamptz NOT NULL DEFAULT now()
          )`,
        )
        .then(() => undefined);
    }
    await globalForPhotos.__autocheckPhotoSchemaReady;
    return true;
  } catch {
    globalForPhotos.__autocheckPhotoSchemaReady = undefined;
    return false;
  }
}

export async function readVehiclePhotos(vehicleIds: readonly string[]): Promise<Record<string, string>> {
  if (vehicleIds.length === 0) return {};
  const map: Record<string, string> = {};
  const store = memoryStore();
  for (const id of vehicleIds) {
    const cached = store.get(id);
    if (cached) map[id] = cached;
  }

  const ready = await ensureTable();
  const pool = getPostgresPool();
  if (!ready || !pool) return map;

  try {
    const result = await pool.query<{ id: string; dataUrl: string }>(
      `SELECT "VehicleId"::text AS id, "DataUrl" AS "dataUrl"
       FROM autocheck."VehiclePhoto"
       WHERE "VehicleId" = ANY($1::uuid[])`,
      [vehicleIds],
    );
    for (const row of result.rows) {
      map[row.id] = row.dataUrl;
    }
  } catch {
    // Graceful fallback to in-memory cache if Postgres is unavailable (e.g. mocked test run).
  }
  return map;
}

export async function saveVehiclePhoto(vehicleId: string, dataUrl: string): Promise<void> {
  memoryStore().set(vehicleId, dataUrl);
  const ready = await ensureTable();
  const pool = getPostgresPool();
  if (!ready || !pool) return;

  try {
    await pool.query(
      `INSERT INTO autocheck."VehiclePhoto" ("VehicleId", "DataUrl", "UpdatedAt")
       VALUES ($1::uuid, $2, now())
       ON CONFLICT ("VehicleId")
       DO UPDATE SET "DataUrl" = EXCLUDED."DataUrl", "UpdatedAt" = now()`,
      [vehicleId, dataUrl],
    );
  } catch {
    // Kept in memoryStore fallback if DB cannot be reached.
  }
}

export async function deleteVehiclePhoto(vehicleId: string): Promise<void> {
  memoryStore().delete(vehicleId);
  const ready = await ensureTable();
  const pool = getPostgresPool();
  if (!ready || !pool) return;

  try {
    await pool.query(
      `DELETE FROM autocheck."VehiclePhoto" WHERE "VehicleId" = $1::uuid`,
      [vehicleId],
    );
  } catch {
    // Ignore DB failure in non-DB modes.
  }
}
