import "server-only";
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
      statement_timeout: 3_000,
      query_timeout: 4_000,
    });
    globalForPg.__autocheckPool.on("error", () => {
      // The pool removes idle clients that lose their connection.
    });
  }
  return globalForPg.__autocheckPool;
}
