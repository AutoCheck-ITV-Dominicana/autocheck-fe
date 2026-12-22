import { formErrorPath } from "@/shared/forms/problem-path";

export const authMessages: Readonly<Record<string, string>> = {
  CREDENCIALES_INVALIDAS: "Correo o contraseña incorrectos.",
  CORREO_NO_VERIFICADO: "El correo aun no ha sido verificado",
  CORREO_EXISTENTE: "El correo ya está registrado.",
  CEDULA_EXISTENTE: "La cédula ya está registrada.",
  CORREO_INVALIDO: "Escribe un correo válido.",
  CORREO_MX_INVALIDO: "El dominio de este correo no recibe mensajes. Revisa la dirección.",
  RECUPERACION_INVALIDA: "El enlace es inválido o venció. Solicita uno nuevo.",
  RECUPERACION_PENDIENTE: "Ya hay un cambio de contraseña en curso. Intenta de nuevo en unos minutos.",
  SESION_EXPIRADA: "Tu sesión expiró. Inicia sesión de nuevo.",
  ACCESO_DENEGADO: "No tienes acceso a esta operación.",
};

const fieldMessages: Readonly<Record<string, string>> = {
  correo: "Escribe un correo válido.",
  cedula: "Escribe la cédula con el formato XXX-XXXXXXX-X.",
  contrasena: "Revisa los requisitos de la contraseña.",
  nuevaContrasena: "Revisa los requisitos de la contraseña.",
  nombre: "Revisa el nombre ingresado.",
};

export function authCode(code: string | undefined) {
  if (code === "email_not_confirmed" || code === "CORREO_NO_CONFIRMADO") return "CORREO_NO_VERIFICADO";
  return code && (Object.hasOwn(authMessages, code) || ["CUENTA_BLOQUEADA", "SOLICITUD_INVALIDA"].includes(code))
    ? code : "SOLICITUD_RECHAZADA";
}

export function authFieldErrors(code: string | undefined, errors: Record<string, string[]> | undefined) {
  const fields: Record<string, string[]> = {};
  for (const path of Object.keys(errors ?? {})) {
    const field = formErrorPath(path);
    if (Object.hasOwn(fieldMessages, field)) fields[field] = [fieldMessages[field]];
  }
  if (code === "CEDULA_EXISTENTE") fields.cedula = [authMessages[code]];
  if (code === "CORREO_EXISTENTE" || code === "CORREO_INVALIDO" || code === "CORREO_MX_INVALIDO") fields.correo = [authMessages[code]];
  return fields;
}
