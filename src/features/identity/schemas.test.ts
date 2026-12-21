import { expect, it } from "vitest";
import { changePasswordSchema, loginSchema, registrationSchema, resetSchema } from "./schemas";

const registration = { correo: "fixture@example.invalid", nombre: "Fixture", cedula: "900-0000001-9" };

it.each([
  ["Ññññññ1!", true],
  ["Fixture123!", true],
  ["Fixture123", false],
  ["fixture123!", false],
  ["FIXTURE123!", false],
  ["ñññññññ١", false],
  ["Ññññññ١!", false],
  ["ñ".repeat(256) + "١", false],
])("aplica la misma política de contraseña a registro y recuperación (%s)", (password, valid) => {
  expect(registrationSchema.safeParse({ ...registration, contrasena: password }).success).toBe(valid);
  expect(resetSchema.safeParse({ token: "fixture", nuevaContrasena: password }).success).toBe(valid);
  expect(changePasswordSchema.safeParse({ contrasenaActual: "legacy", nuevaContrasena: password }).success).toBe(valid);
});

it.each([
  ["900-0000001-9", true],
  ["90000000019", true],
  ["900-0000001-0", false],
  ["90000000019\n", false],
  [" 90000000019", false],
  ["00000000000", false],
])("valida formato y checksum de cédula (%s)", (cedula, valid) => {
  expect(registrationSchema.safeParse({ ...registration, cedula, contrasena: "Fixture123!" }).success).toBe(valid);
});

it("mantiene el login de contraseñas existentes y rechaza correos con espacios", () => {
  expect(loginSchema.safeParse({ correo: registration.correo, contrasena: "Fixture123" }).success).toBe(true);
  expect(loginSchema.safeParse({ correo: " " + registration.correo, contrasena: "Fixture123" }).success).toBe(false);
});
