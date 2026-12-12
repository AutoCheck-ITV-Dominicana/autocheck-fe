"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "./classes";
import { Button } from "./controls";
import { PortalNavigation, type NavigationAction, type NavigationItem } from "./layout";

export function RoleSidebar({ label, items, header, action }: {
  label: string;
  items: readonly NavigationItem[];
  header?: ReactNode;
  action?: NavigationAction;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);

  function collapse() {
    if (!expanded) return;
    trigger.current?.focus();
    setExpanded(false);
  }

  return <div className="min-w-0 self-start lg:sticky lg:top-4"
    onKeyDown={(event) => {
      if (event.key !== "Escape" || !expanded) return;
      event.stopPropagation();
      collapse();
    }}>
    <Button ref={trigger} size="touch" variant="secondary"
      className="w-full justify-between lg:hidden"
      aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
      Menú del portal <ChevronDown aria-hidden className={cn("size-5", expanded && "rotate-180")} />
    </Button>
    <PortalNavigation id={id} label={label} items={items} header={header} action={action} onNavigate={collapse}
      className={cn("mt-2 lg:mt-0 lg:block lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto", !expanded && "hidden")} />
  </div>;
}
