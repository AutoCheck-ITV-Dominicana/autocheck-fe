import "server-only";
import { createApiClient } from "./client";
import { RequestFailure } from "./deadline";

export function autoCheckApi(options: Pick<Parameters<typeof createApiClient>[0], "token" | "refresh" | "onInvalidSession"> = {}) {
  const baseUrl = process.env.AUTOCHECK_API_URL?.trim();
  if (!baseUrl) throw new RequestFailure("configuration");
  const parsed = URL.parse(baseUrl);
  if (!parsed) throw new RequestFailure("configuration");

  const localApi = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  const fullStackFixture = process.env.AUTOCHECK_E2E_FULLSTACK === "1" && parsed.hostname === "postgres";
  if (parsed.protocol !== "https:" && (process.env.VERCEL === "1"
    || (process.env.NODE_ENV === "production" && !localApi && !fullStackFixture))) {
    throw new RequestFailure("configuration");
  }

  return createApiClient({
    baseUrl,
    timeoutMs: process.env.AUTOCHECK_API_TIMEOUT_MS === undefined
      ? undefined : Number(process.env.AUTOCHECK_API_TIMEOUT_MS),
    ...options,
  });
}
