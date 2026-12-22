import { expect, it } from "vitest";
import { changePasswordSchema, registrationSchema, resetSchema } from "./schemas";

it.each([
  ["Áññññññ1!", true],
  ["Áññññññ١!", false],
  ["ñññññññ١!", false],
  ["AAAAAAA1!", false],
  ["Abcdefg! ", false],
  ["Fixture123", false],
  ["Fixture123!", true],
  ["ññññññññ", false],
  ["١٢٣٤٥٦٧٨", false],
  ["ññññññ١", false],
  ["ñ".repeat(256) + "١", false],
])("aplica la misma política de contraseña a registro y recuperación (%s)", (password, valid) => {
  expect(registrationSchema.safeParse({
    correo: "fixture@example.invalid", contrasena: password, nombre: "Fixture", cedula: "900-0000001-9",
  }).success).toBe(valid);
  expect(resetSchema.safeParse({ nuevaContrasena: password }).success).toBe(valid);
});

it("rechaza cédulas con dígito incorrecto y correos con espacios en la frontera del esquema", () => {
  const valid = { correo: "fixture@example.invalid", contrasena: "Fixture123!", nombre: "Fixture", cedula: "900-0000001-9" };
  expect(registrationSchema.safeParse(valid).success).toBe(true);
  expect(registrationSchema.safeParse({ ...valid, cedula: "900-0000001-8" }).success).toBe(false);
  expect(registrationSchema.safeParse({ ...valid, correo: "fi xture@example.invalid" }).success).toBe(false);
  expect(registrationSchema.safeParse({ ...valid, correo: " fixture@example.invalid" }).success).toBe(false);
});

it("exige la contraseña actual solo en el cambio autenticado y conserva su valor literal", () => {
  const reset = { nuevaContrasena: "Nueva123!" };
  const change = { ...reset, contrasenaActual: " anterior " };
  expect(changePasswordSchema.parse(change)).toEqual(change);
  expect(resetSchema.safeParse(change).success).toBe(false);
  for (const contrasenaActual of [undefined, "", "   ", "a".repeat(257)]) {
    expect(changePasswordSchema.safeParse({ ...reset, contrasenaActual }).success).toBe(false);
  }
});
