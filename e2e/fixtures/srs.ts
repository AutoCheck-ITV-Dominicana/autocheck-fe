import { randomInt } from "node:crypto";

export function testCedula() {
  const prefix = "900" + String(randomInt(10_000_000)).padStart(7, "0");
  const sum = Array.from(prefix, Number).reduce((total, digit, index) => {
    const product = digit * (index % 2 + 1);
    return total + Math.floor(product / 10) + product % 10;
  }, 0);
  return prefix.slice(0, 3) + "-" + prefix.slice(3) + "-" + (10 - sum % 10) % 10;
}

export const actors = {
  citizen: { correo: "ciudadano1@example.test", contrasena: "Abc12345!" },
  inspector: { correo: "inspector.e2e@example.test", contrasena: "Abc12345!" },
  admin: { correo: "admin1@example.test", contrasena: "Abc12345!" },
};
export const ids = {
  center: "10000000-0000-4000-8000-000000000001",
  ramp: "10000000-0000-4000-8000-000000000002",
  inspector: "11000000-0000-4000-8000-000000000011",
  model: "20000000-0000-0000-0000-000000000002",
  color: "20000000-0000-0000-0000-000000000003",
};
export const limits = {
  retentionSeconds: [299, 300, 301],
  inactivitySeconds: [3599, 3600],
  loginLockSeconds: [899, 900],
  defects: [
    { l: 3, md: 1, g: 0, m: 3, verdict: "Aprobado" },
    { l: 4, md: 0, g: 0, m: 3, verdict: "Rechazado" },
    { l: 4, md: 0, g: 0, m: 4, verdict: "Aprobado" },
    { l: 0, md: 2, g: 0, m: 4, verdict: "Rechazado" },
    { l: 0, md: 0, g: 1, m: 4, verdict: "Rechazado" },
  ],
  approvals: [19, 20, 21],
} as const;
