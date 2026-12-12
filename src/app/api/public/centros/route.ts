import { connection, NextResponse } from "next/server";
import { enrichPublicCenter, FALLBACK_PUBLIC_CENTERS, type RawCenterRow } from "@/features/centers/geo";
import { getPostgresPool } from "@/shared/db/postgres";

export async function GET() {
  await connection();
  try {
    const pool = getPostgresPool();
    if (!pool) {
      return NextResponse.json(
        { source: "catalog", items: FALLBACK_PUBLIC_CENTERS },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const result = await pool.query<RawCenterRow>(
      `SELECT
        c."Id"::text AS id,
        c."Name" AS nombre,
        c."Address" AS direccion,
        COUNT(DISTINCT r."Id") FILTER (WHERE r."Active")::int AS rampas
      FROM autocheck."Center" c
      LEFT JOIN autocheck."Ramp" r ON r."CenterId" = c."Id"
      WHERE c."Active" = true
      GROUP BY c."Id", c."Name", c."Address"
      ORDER BY c."Id"`,
    );

    return NextResponse.json(
      { source: "database", items: result.rows.map(enrichPublicCenter) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { source: "fallback", items: FALLBACK_PUBLIC_CENTERS },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
