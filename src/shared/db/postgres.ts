import { Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & { __autocheckPool?: Pool };

export function getPostgresPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) return null;
  if (!globalForPg.__autocheckPool) {
    globalForPg.__autocheckPool = new Pool({
      connectionString,
      max: 6,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 2_500,
    });
  }
  return globalForPg.__autocheckPool;
}
