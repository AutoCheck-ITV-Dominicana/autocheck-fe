import { Resolver } from "node:dns/promises";

function missing(error: unknown): error is Error & { code: "ENODATA" | "ENOTFOUND" } {
  return error instanceof Error && "code" in error && (error.code === "ENODATA" || error.code === "ENOTFOUND");
}

// RFC 5321 allows an implicit MX when the domain has an address record.
export async function acceptsMail(domain: string, resolver = new Resolver({ timeout: 1200, tries: 1 })) {
  try {
    const records = await resolver.resolveMx(domain + ".");
    if (records.length) return records.some(({ exchange }) => exchange !== "" && exchange !== ".");
  } catch (error) {
    // A temporary DNS error is inconclusive. Let the provider attempt delivery.
    if (!missing(error)) return true;
    if (error.code === "ENOTFOUND") return false;
  }
  const addresses = await Promise.allSettled([resolver.resolve4(domain + "."), resolver.resolve6(domain + ".")]);
  return addresses.some((result) => result.status === "fulfilled" ? result.value.length > 0 : !missing(result.reason));
}
