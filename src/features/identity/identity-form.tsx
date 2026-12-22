"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, Info, Lock, Mail } from "lucide-react";
import { useForm, type DefaultValues, type FieldValues, type Path, type Resolver } from "react-hook-form";
import { z } from "zod";
import { ActionLink, Button, Input } from "@/components/ui/controls";
import { Stepper } from "@/components/ui/stepper";
import { FormField } from "@/components/ui/form-field";
import { AlertBanner } from "@/components/ui/feedback";
import { useHydrated } from "@/core/use-hydrated";
import { authFieldErrors, authMessages } from "./auth-feedback";
import { sessionAction, SessionActionError } from "./bff-client";
import { roleHome } from "./profile";
import { changePasswordSchema, loginSchema, passwordRules, recoverySchema, registrationSchema, resetSchema, stripEmailWhitespace } from "./schemas";
import { CedulaInput } from "./cedula-input";
import { useSession } from "./session-context";

type Field<T extends FieldValues> = {
  name: Path<T>;
  label: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  section?: number;
  document?: boolean;
  hint?: string;
  placeholder?: string;
  checklist?: boolean;
};

function PasswordChecklist({ value, id }: { value: string; id: string }) {
  return <ul id={id} className="space-y-1 text-xs text-muted" aria-label="Requisitos de contraseña">
    {passwordRules.map(({ label, test }) => {
      const satisfied = test(value);
      return <li key={label} className="flex items-center gap-2">
        <span aria-hidden="true" className={satisfied ? "text-status-approved" : "text-subtle"}>{satisfied ? "✓" : "○"}</span>
        <span className="sr-only">{satisfied ? "Cumplido. " : "Pendiente. "}</span>{label}
      </li>;
    })}
  </ul>;
}

function FieldInput({ field, type, autoComplete, placeholder, checklist }: {
  field: Parameters<typeof Input>[0];
  type: "text" | "email" | "password";
  autoComplete?: string;
  placeholder?: string;
  checklist?: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const isEmail = type === "email";
  const effectiveType = isPassword && !revealed ? "password" : "text";
  const checklistId = useId();
  const emailInput: ComponentProps<typeof Input> | undefined = isEmail ? {
    inputMode: "email",
    autoCapitalize: "none",
    spellCheck: false,
    onKeyDown: (event) => { if (event.key.length === 1 && /\s/u.test(event.key)) event.preventDefault(); },
    onChange: (event) => {
      const input = event.currentTarget;
      const clean = stripEmailWhitespace(input.value);
      const caret = stripEmailWhitespace(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
      if (input.value !== clean) {
        input.value = clean;
        input.setSelectionRange(caret, caret);
      }
      field.onChange?.(event);
    },
  } : undefined;

  if (!isPassword && !isEmail) {
    return <Input {...field} type={effectiveType} autoComplete={autoComplete} placeholder={placeholder} />;
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-subtle">
          {isEmail ? <Mail className="size-4" /> : <Lock className="size-4" />}
        </span>
        <Input {...field} {...emailInput} type={effectiveType} autoComplete={autoComplete} placeholder={placeholder}
          aria-describedby={checklist ? [field["aria-describedby"], checklistId].filter(Boolean).join(" ") : field["aria-describedby"]}
          className={isPassword ? "pr-11 pl-10" : "pl-10"} />
        {isPassword && (
          <button type="button" onClick={() => setRevealed(!revealed)}
            aria-label={revealed ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center rounded-e-control text-subtle transition-colors hover:text-primary">
            {revealed ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
          </button>
        )}
      </div>
      {checklist && <PasswordChecklist id={checklistId} value={String(field.value ?? "")} />}
    </div>
  );
}

function IdentityForm<T extends FieldValues>({ resolver, defaults, fields, label, messages = authMessages, steps, sections, submit, onError, footerLink, successView }: {
  resolver: Resolver<T>;
  defaults: DefaultValues<T>;
  fields: Field<T>[];
  messages?: typeof authMessages;
  label: string;
  steps?: readonly string[];
  sections?: readonly string[];
  submit(values: T): Promise<string | void>;
  onError?(code: string | undefined, values: T): void;
  footerLink?: { href: string; label: string };
  successView?: (message: string) => React.ReactNode;
}) {
  const { formState, control, handleSubmit, setError, setFocus, trigger } = useForm<T>({
    resolver, defaultValues: defaults,
  });
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const ready = useHydrated();
  const [section, setSection] = useState(0);
  const sectionId = useId();
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  const previousSection = useRef(0);
  const errorFocus = useRef<Path<T> | null>(null);
  const activeFields = fields.filter((field) => (field.section ?? 0) === section);
  const progress = sections ?? steps;
  const canContinue = sections && section < sections.length - 1;

  useEffect(() => {
    if (formState.isSubmitting) return;
    if (errorFocus.current) {
      setFocus(errorFocus.current);
      errorFocus.current = null;
    } else if (previousSection.current !== section) {
      sectionHeading.current?.focus();
    }
    previousSection.current = section;
  }, [section, formState.isSubmitting, setFocus]);

  async function submitAll(values: T) {
    setMessage("");
    try {
      const feedback = await submit(values);
      setMessage(feedback ?? "");
      setDone(true);
    } catch (error) {
      const problem = error instanceof SessionActionError ? error.problem : null;
      onError?.(problem?.codigo, values);
      let firstError: Field<T> | undefined;
      for (const [path, messages] of Object.entries(authFieldErrors(problem?.codigo, problem?.errors))) {
        const field = fields.find(({ name }) => name === path);
        if (field && Array.isArray(messages) && typeof messages[0] === "string") {
          setError(field.name, { type: "server", message: messages[0] });
          if (!firstError || (field.section ?? 0) < (firstError.section ?? 0)) firstError = field;
        }
      }
      if (firstError && sections) {
        errorFocus.current = firstError.name;
        setSection(firstError.section ?? 0);
      }
      const retryAfter = error instanceof SessionActionError ? Number(error.retryAfter) : 0;
      const rateLimited = error instanceof SessionActionError && error.status === 429;
      const fallback = retryAfter > 0 ? "Vuelve a intentar en " + retryAfter + " s."
        : rateLimited ? "Demasiadas solicitudes. Espera un minuto y vuelve a intentar." : "La solicitud no pudo completarse.";
      if (rateLimited && problem?.codigo === "CUENTA_BLOQUEADA") {
        setMessage(retryAfter > 0 ? "Cuenta bloqueada. " + fallback
          : "Cuenta bloqueada. El bloqueo dura 15 minutos desde el quinto intento fallido.");
        return;
      }
      if (rateLimited && (!problem?.codigo || problem.codigo === "SOLICITUD_RECHAZADA")) {
        setMessage(fallback);
        return;
      }
      setMessage(firstError && sections ? "Revisa el campo indicado." : (problem?.codigo && Object.hasOwn(messages, problem.codigo) ? messages[problem.codigo] : fallback));
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || done || formState.isSubmitting) return;
    if (canContinue) {
      setMessage("");
      const valid = await trigger(activeFields.map(({ name }) => name), { shouldFocus: true });
      if (valid) setSection(section + 1);
      return;
    }
    await handleSubmit(submitAll, (errors) => {
      const invalid = fields.find(({ name }) => errors[name]);
      if (invalid) setSection(invalid.section ?? 0);
    })(event);
  }

  return (
    <form className="space-y-4" method="post" noValidate onSubmit={onSubmit} aria-busy={formState.isSubmitting}>
      {progress && <Stepper steps={progress} current={done ? progress.length : section} label="Progreso del formulario" />}
      {(!done || !sections) && <fieldset disabled={!ready || formState.isSubmitting} className="space-y-4"
        aria-labelledby={sections ? sectionId : undefined}>
        {sections && <h2 id={sectionId} ref={sectionHeading} tabIndex={-1}
          className="border-s-4 border-s-brand-accent pl-3 text-lg font-semibold text-primary">{sections[section]}</h2>}
        {activeFields.map(({ name, label, type = "text", autoComplete, document, hint, placeholder, checklist }) => <FormField key={name} control={control} name={name} label={label} hint={hint}>
            {(field) => document ? <CedulaInput {...field} value={String(field.value ?? "")} placeholder="XXX-XXXXXXX-X" />
              : <FieldInput field={field} type={type} autoComplete={autoComplete} placeholder={placeholder} checklist={checklist} />}
          </FormField>)}
        {footerLink && <div className="flex justify-end">
          <Link href={footerLink.href} className="text-xs font-semibold text-brand-primary hover:underline">{footerLink.label}</Link>
        </div>}
        <div className="flex flex-wrap gap-2.5 pt-1">
          {section > 0 && <Button type="button" variant="secondary" size="touch" onClick={() => setSection(section - 1)}>Atrás</Button>}
          <Button type="submit" size={sections ? "touch" : "default"} disabled={done} className={section > 0 ? "flex-1" : "w-full"}>
            {sections && formState.isSubmitting ? "Registrando…" : canContinue ? "Continuar" : label}
          </Button>
        </div>
      </fieldset>}
      {message && (done && successView ? successView(message) : <AlertBanner variant={done ? "notice" : "error"}>{message}</AlertBanner>)}
    </form>
  );
}

const email = { name: "correo", label: "Correo electrónico", type: "email", autoComplete: "email", placeholder: "nombre@ejemplo.com" } as const;
const password = { name: "contrasena", label: "Contraseña", type: "password", placeholder: "••••••••" } as const;

export function LoginForm({ renew }: { renew: boolean }) {
  const { login, revalidate } = useSession();
  const [unverifiedEmail, setUnverifiedEmail] = useState("");

  useEffect(() => {
    if (!renew) return;
    let active = true;
    void revalidate().then((profile) => {
      if (!active || !profile) return;
      window.location.replace(roleHome[profile.rol]);
    });
    return () => { active = false; };
  }, [renew, revalidate]);

  return (
    <div className="space-y-4">
      <IdentityForm<z.infer<typeof loginSchema>> resolver={zodResolver(loginSchema)}
        defaults={{ correo: "", contrasena: "" }}
        fields={[email, { ...password, autoComplete: "current-password" }]}
        label="Iniciar sesión"
        footerLink={{ href: "/recuperacion", label: "Recuperar contraseña" }}
        onError={(code, body) => setUnverifiedEmail(code === "CORREO_NO_VERIFICADO" ? body.correo : "")}
        submit={async (body) => {
          setUnverifiedEmail("");
          const profile = await login(body);
          // A new document uses the just-committed session cookies for the portal.
          window.location.replace(roleHome[profile.rol]);
        }} />
      {unverifiedEmail
        ? <ResendConfirmationForm key={unverifiedEmail} initialEmail={unverifiedEmail} />
        : <Link href="/verificar-correo" className="text-sm font-semibold text-brand-primary hover:underline">Confirmar mi correo</Link>}
      <div className="border-t border-border-soft pt-4">
        <ActionLink secondary href="/registro" className="w-full">Crear cuenta ciudadana</ActionLink>
      </div>
    </div>
  );
}

export function RegistrationForm() {
  return <div className="space-y-4">
    <IdentityForm<z.infer<typeof registrationSchema>> resolver={zodResolver(registrationSchema)}
      defaults={{ nombre: "", cedula: "", correo: "", contrasena: "" }}
      fields={[
        { name: "nombre", label: "Nombre", autoComplete: "name", placeholder: "Tu nombre completo" },
        { name: "cedula", label: "Cédula", document: true, hint: "Escribe los 11 dígitos. Los guiones se agregan automáticamente." },
        { ...email, section: 1 },
        { ...password, autoComplete: "new-password", section: 1, checklist: true },
      ]}
      label="Registrarme" sections={["Datos personales", "Datos de acceso"]}
      submit={async (body) => {
        const result = await sessionAction("registro", body);
        return result.estado === "PENDIENTE_CONFIRMACION"
          ? "Confirma tu correo para iniciar sesión." : "Cuenta activa. Ya puedes iniciar sesión.";
      }}
      successView={(feedback) => (
        <div className="space-y-4 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-status-approved-bg text-status-approved">
            <CheckCircle2 aria-hidden className="size-7" />
          </span>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-primary">Cuenta creada exitosamente</h2>
            <AlertBanner variant="notice">{feedback}</AlertBanner>
          </div>
          <div className="rounded-control border border-border-soft bg-surface-soft p-4 text-left text-xs text-muted">
            <p className="font-semibold text-primary">Próximos pasos</p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>Inicia sesión con tu correo y contraseña.</li>
              <li>Registra tu vehículo en el portal ciudadano.</li>
              <li>Elige centro, fecha y horario para tu inspección.</li>
            </ul>
          </div>
          <ActionLink href="/login" className="w-full">Ir a iniciar sesión</ActionLink>
        </div>
      )} />
    <div className="flex items-start gap-2 rounded-control border border-border-soft bg-surface-soft/60 p-3 text-xs text-muted">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-primary" />
      <span>Al registrarte obtienes acceso como ciudadano para gestionar vehículos, citas y certificados.</span>
    </div>
  </div>;
}

export function ResendConfirmationForm({ initialEmail = "" }: { initialEmail?: string }) {
  return <IdentityForm<z.infer<typeof recoverySchema>> resolver={zodResolver(recoverySchema)}
    defaults={{ correo: initialEmail }} fields={[{ ...email, label: "Correo para confirmación" }]} label="Reenviar correo de verificación"
    submit={async (body) => {
      await sessionAction("reenviar", body);
      return "Si tu cuenta está pendiente de confirmación, recibirás un nuevo enlace.";
    }} />;
}

export function RecoveryForm() {
  return <IdentityForm<z.infer<typeof recoverySchema>> resolver={zodResolver(recoverySchema)}
    defaults={{ correo: "" }} fields={[email]} label="Solicitar recuperación"
    submit={async (body) => {
      await sessionAction("recuperacion", body);
      return "Si la cuenta existe, recibirás instrucciones de recuperación.";
    }} />;
}

const newPasswordField = {
  name: "nuevaContrasena", label: "Nueva contraseña", type: "password", autoComplete: "new-password", checklist: true,
} as const;

export function ChangePasswordForm() {

  return <IdentityForm<z.infer<typeof changePasswordSchema>> resolver={zodResolver(changePasswordSchema)}
    messages={{ ...authMessages, CREDENCIALES_INVALIDAS: "La contraseña actual es incorrecta." }}
    defaults={{ contrasenaActual: "", nuevaContrasena: "" }}
    fields={[
      { name: "contrasenaActual", label: "Contraseña actual", type: "password", autoComplete: "current-password" },
      newPasswordField,
    ]}
    label="Guardar contraseña"
    submit={async (body) => {
      await sessionAction("cambio-directo", body);
      // El BFF ya eliminó las cookies. Marcar la sesión anónima aquí dispara otra navegación a /login.
      window.location.replace("/login?contrasena=cambiada");
    }} />;
}

export function RequestPasswordChangeForm() {
  return <IdentityForm resolver={zodResolver(z.strictObject({}))}
    defaults={{}} fields={[]} label="Enviar enlace de cambio"
    submit={async () => {
      await sessionAction("cambiar-contrasena", undefined);
      return "Revisa tu correo. Te enviamos un enlace para cambiar tu contraseña.";
    }} />;
}

export function ResetForm({ flow }: { flow: string }) {
  const { clear } = useSession();

  return <IdentityForm<z.infer<typeof resetSchema>> resolver={zodResolver(resetSchema)}
    defaults={{ nuevaContrasena: "" }}
    fields={[newPasswordField]}
    label="Restablecer contraseña"
    submit={async (body) => {
      await sessionAction("restablecimiento", { ...body, flow });
      clear();
      return "Contraseña restablecida. Inicia sesión de nuevo.";
    }} />;
}
