"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { NavigationAction, NavIconKey } from "@/components/ui/layout";
import { RoleSidebar } from "@/components/ui/role-sidebar";

export type PortalItem = { label: string; href: string; icon?: NavIconKey };
export function PortalNav({ items, header, action }: { items: PortalItem[]; header?: ReactNode; action?: NavigationAction }) {
  const path = usePathname();
  const active = items.toSorted((a, b) => b.href.length - a.href.length).find(item =>
    path === item.href || (item.href !== items[0].href && path.startsWith(item.href + "/")));
  return <RoleSidebar label="Portal" header={header} action={action}
    items={items.map(item => ({ ...item, current: item === active }))} />;
}
