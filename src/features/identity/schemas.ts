import { z } from "zod";

const correo = z.string().max(254)
  .regex(/^\S+$/, "El correo no puede contener espacios.")
  .email("Escribe un correo válido.");
const password = z.string().min(8).max(256)
  .regex(/\p{Lu}/u, "Incluye al menos una mayúscula.")
  .regex(/\p{Ll}/u, "Incluye al menos una minúscula.")
  .regex(/[0-9]/, "Incluye al menos un número.")
  .regex(/[\p{P}\p{S}]/u, "Incluye al menos un símbolo.");

function isValidCedula(value: string): boolean {
  if ((value.length !== 11 && value.length !== 13) ||
      !/^(?:[0-9]{11}|[0-9]{3}-[0-9]{7}-[0-9])$/.test(value)) return false;
  const digits = value.replaceAll("-", "");
  if (digits === "00000000000") return false;
  const sum = Array.from(digits.slice(0, 10), Number).reduce((total, digit, index) => {
    const product = digit * (index % 2 + 1);
    return total + Math.floor(product / 10) + product % 10;
  }, 0);
  return (10 - sum % 10) % 10 === Number(digits[10]);
}

const registrationIdentity = {
  nombre: z.string().trim().min(1, "Escribe tu nombre.").max(120),
  cedula: z.string().refine(isValidCedula, "Escribe una cédula dominicana válida de 11 dígitos."),
};
const registrationCredentials = { correo, contrasena: password };
export const registrationSchema = z.strictObject({ ...registrationIdentity, ...registrationCredentials });
export const loginSchema = z.strictObject({ correo, contrasena: z.string().min(1).max(256) });
export const recoverySchema = z.strictObject({ correo });
export const resetSchema = z.strictObject({ token: z.string().min(1).max(8192), nuevaContrasena: password });
export const changePasswordSchema = z.strictObject({ contrasenaActual: z.string().min(1).max(256), nuevaContrasena: password });
