"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useNotifications } from "@/shared/notifications/context";
import { Button } from "@/components/ui/controls";
import type { Rol } from "@/shared/api/contract.generated";
import type { SessionProfile } from "./profile";
import { useSession } from "./session-context";

const roleBadge: Record<Rol, { code: string; label: string }> = {
  Ciudadano: { code: "CI", label: "Ciudadano" },
  Inspector: { code: "IN", label: "Inspector" },
  Administrador: { code: "AD", label: "Administrador" },
};

export function SessionControls({ profile }: { profile: SessionProfile }) {
  const session = useSession();
  const { initialize } = session;
  const role = profile.rol;
  const router = useRouter();
  const { notify } = useNotifications();
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    initialize(profile);
  }, [initialize, profile]);

  useEffect(() => {
    if (closing) return;
    if (session.status === "expired") router.replace("/sesion-expirada");
    if (session.status === "anonymous") router.replace("/login");
    if (session.status === "active" && session.profile.rol !== role) router.refresh();
  }, [closing, role, router, session.status, session.profile]);

  async function logout() {
    setClosing(true);
    try {
      await session.logout();
    } catch {
      notify({ kind: "error", message: "No se pudo confirmar el cierre de sesión con AutoCheck." });
    } finally {
      window.location.replace("/login");
    }
  }

  const badge = roleBadge[role];
  return <div className="flex flex-wrap items-center gap-2.5">
    <div className="hidden items-center gap-2 rounded-full border border-border-soft bg-surface-soft py-1 pr-3 pl-1 sm:flex">
      <span aria-hidden className="grid size-7 place-items-center rounded-full bg-brand-primary text-xs font-bold text-on-brand">
        {badge.code}
      </span>
      <span className="text-xs font-semibold text-primary">{badge.label}</span>
    </div>
    <Button size={role === "Inspector" ? "touch" : "default"} variant="secondary" disabled={closing} onClick={() => void logout()}>
      <LogOut aria-hidden className="size-4" />Cerrar sesión
    </Button>
  </div>;
}
