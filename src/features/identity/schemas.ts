import { z } from "zod";

export const stripEmailWhitespace = (value: string) => value.replace(/\s/gu, "");
const correo = z.string().max(254).email("Escribe un correo válido.");

export const passwordRules = [
  { label: "Entre 8 y 256 caracteres", test: (value: string) => value.length >= 8 && value.length <= 256 },
  { label: "Incluye al menos una mayúscula.", test: (value: string) => /\p{Lu}/u.test(value) },
  { label: "Incluye al menos una minúscula.", test: (value: string) => /\p{Ll}/u.test(value) },
  { label: "Incluye al menos un número.", test: (value: string) => /[0-9]/.test(value) },
  { label: "Incluye al menos un carácter especial.", test: (value: string) => /[\p{P}\p{S}]/u.test(value) },
];

const password = z.string().superRefine((value, context) => {
  for (const rule of passwordRules) {
    if (!rule.test(value)) context.addIssue({ code: "custom", message: rule.label });
  }
});

function validCedula(value: string) {
  const digits = value.replaceAll("-", "");
  if (/^0+$/.test(digits)) return false;
  let sum = 0;
  for (let index = 0; index < 10; index++) {
    const product = Number(digits[index]) * (index % 2 === 0 ? 1 : 2);
    sum += product > 9 ? product - 9 : product;
  }
  return (10 - sum % 10) % 10 === Number(digits[10]);
}

const registrationIdentity = {
  nombre: z.string().trim().min(1, "Escribe tu nombre.").max(120),
  cedula: z.string().length(13, "Escribe los 11 dígitos de tu cédula.")
    .regex(/^[0-9]{3}-[0-9]{7}-[0-9]$/, "Usa el formato XXX-XXXXXXX-X.")
    .refine(validCedula, "Verifica el dígito final de la cédula."),
};
const registrationCredentials = { correo, contrasena: password };
export const registrationSchema = z.strictObject({ ...registrationIdentity, ...registrationCredentials });
export const loginSchema = z.strictObject({ correo, contrasena: z.string().min(1).max(256) });
export const recoverySchema = z.strictObject({ correo });
export const resetSchema = z.strictObject({ nuevaContrasena: password });
export const changePasswordSchema = resetSchema.extend({
  contrasenaActual: z.string().max(256).refine(value => value.trim().length > 0, "Escribe tu contraseña actual."),
});
export const resetSubmissionSchema = resetSchema.extend({ flow: z.uuid() });
