import "server-only";
import { getPostgresPool } from "@/shared/db/postgres";

const MAX_IN_MEMORY_PHOTOS = 48;
const globalForPhotos = globalThis as typeof globalThis & {
  __autocheckVehiclePhotos?: Map<string, string>;
};

function memoryStore() {
  return globalForPhotos.__autocheckVehiclePhotos ??= new Map();
}

// Callers supply only IDs scoped to vehicles owned by the authenticated actor.
export async function readVehiclePhotos(vehicleIds: readonly string[]): Promise<Record<string, string>> {
  if (vehicleIds.length === 0) return {};
  try {
    const pool = getPostgresPool();
    if (!pool) {
      const store = memoryStore();
      return Object.fromEntries(vehicleIds.flatMap(id => {
        const photo = store.get(id);
        return photo ? [[id, photo]] : [];
      }));
    }

    const result = await pool.query<{ id: string; dataUrl: string }>(
      `SELECT "VehicleId"::text AS id, "DataUrl" AS "dataUrl"
       FROM autocheck."VehiclePhoto"
       WHERE "VehicleId" = ANY($1::uuid[])`,
      [vehicleIds],
    );
    return Object.fromEntries(result.rows.map(({ id, dataUrl }) => [id, dataUrl]));
  } catch {
    // Vehicle details remain usable when the optional photo display is unavailable.
    return {};
  }
}

export async function saveVehiclePhoto(vehicleId: string, dataUrl: string): Promise<void> {
  const pool = getPostgresPool();
  if (!pool) {
    const store = memoryStore();
    if (!store.has(vehicleId) && store.size >= MAX_IN_MEMORY_PHOTOS) {
      throw new Error("Almacenamiento temporal de fotos lleno.");
    }
    store.set(vehicleId, dataUrl);
    return;
  }

  await pool.query(
    `INSERT INTO autocheck."VehiclePhoto" ("VehicleId", "DataUrl", "UpdatedAt")
     VALUES ($1::uuid, $2, now())
     ON CONFLICT ("VehicleId")
     DO UPDATE SET "DataUrl" = EXCLUDED."DataUrl", "UpdatedAt" = now()`,
    [vehicleId, dataUrl],
  );
}

export async function deleteVehiclePhoto(vehicleId: string): Promise<void> {
  const pool = getPostgresPool();
  if (!pool) {
    memoryStore().delete(vehicleId);
    return;
  }

  await pool.query(
    `DELETE FROM autocheck."VehiclePhoto" WHERE "VehicleId" = $1::uuid`,
    [vehicleId],
  );
}
