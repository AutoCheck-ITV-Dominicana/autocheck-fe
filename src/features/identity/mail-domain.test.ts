import type { Resolver } from "node:dns/promises";
import { expect, it, vi } from "vitest";
import { acceptsMail } from "./mail-domain";

const dnsError = (code: string) => Object.assign(new Error("DNS fixture"), { code });

it("rechaza MX nulo y conserva la entrega por MX explícito", async () => {
  const resolveMx = vi.fn()
    .mockResolvedValueOnce([{ priority: 0, exchange: "" }])
    .mockResolvedValueOnce([{ priority: 10, exchange: "mx.example.test" }]);
  const resolve4 = vi.fn();
  const resolver = { resolveMx, resolve4 } as unknown as Resolver;
  expect(await acceptsMail("example.test", resolver)).toBe(false);
  expect(await acceptsMail("example.test", resolver)).toBe(true);
  expect(resolveMx).toHaveBeenCalledWith("example.test.");
  expect(resolve4).not.toHaveBeenCalled();
});

it("admite MX implícito y trata una falla temporal como inconclusa", async () => {
  const resolveMx = vi.fn()
    .mockRejectedValueOnce(dnsError("ENODATA"))
    .mockRejectedValueOnce(dnsError("ENOTFOUND"))
    .mockRejectedValueOnce(dnsError("ETIMEOUT"));
  const resolver = {
    resolveMx,
    resolve4: vi.fn().mockResolvedValue(["192.0.2.1"]),
    resolve6: vi.fn().mockRejectedValue(dnsError("ENODATA")),
  } as unknown as Resolver;
  expect(await acceptsMail("example.test", resolver)).toBe(true);
  expect(await acceptsMail("example.test", resolver)).toBe(false);
  expect(await acceptsMail("example.test", resolver)).toBe(true);
});
