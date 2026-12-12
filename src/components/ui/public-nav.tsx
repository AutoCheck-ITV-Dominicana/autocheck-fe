"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "./classes";

export const PUBLIC_NAV_ITEMS = [
  { href: "/", label: "Inicio", sectionId: null },
  { href: "#centros", label: "Centros", sectionId: "centros" },
  { href: "#preguntas", label: "Preguntas frecuentes", sectionId: "preguntas" },
  { href: "#contacto", label: "Contacto", sectionId: "contacto" },
] as const;

export type PublicNavHref = (typeof PUBLIC_NAV_ITEMS)[number]["href"];

const VALID_HASHES = new Set<string>(["#centros", "#preguntas", "#contacto"]);

function resolveInitialHref(): PublicNavHref {
  if (typeof window !== "undefined" && VALID_HASHES.has(window.location.hash)) {
    return window.location.hash as PublicNavHref;
  }
  return "/";
}

export function PublicNav({ className }: { className?: string }) {
  const [activeHref, setActiveHref] = useState<PublicNavHref>("/");
  const navRef = useRef<HTMLElement>(null);
  const scrollLockTimer = useRef<number | null>(null);

  const syncScroll = useCallback(() => {
    if (scrollLockTimer.current !== null) return;
    const doc = document.documentElement;
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= doc.scrollHeight - 24) {
      setActiveHref("#contacto");
      return;
    }
    const headerBottom = navRef.current?.parentElement?.getBoundingClientRect().bottom ?? 80;
    for (const item of [...PUBLIC_NAV_ITEMS].reverse()) {
      if (!item.sectionId) continue;
      const section = document.getElementById(item.sectionId);
      if (!section) continue;
      const scrollMargin = Number.parseFloat(window.getComputedStyle(section).scrollMarginTop) || 0;
      if (section.getBoundingClientRect().top <= Math.max(headerBottom, scrollMargin) + 8) {
        setActiveHref(item.href);
        return;
      }
    }
    setActiveHref("/");
  }, []);

  const lockScrollSpy = useCallback(() => {
    if (scrollLockTimer.current !== null) {
      window.clearTimeout(scrollLockTimer.current);
    }
    scrollLockTimer.current = window.setTimeout(() => {
      scrollLockTimer.current = null;
      syncScroll();
    }, 750);
  }, [syncScroll]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => setActiveHref(resolveInitialHref()));
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const next = resolveInitialHref();
      lockScrollSpy();
      setActiveHref(next);
    };

    window.addEventListener("hashchange", handleHashChange);
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      window.removeEventListener("scroll", syncScroll);
      if (scrollLockTimer.current !== null) {
        window.clearTimeout(scrollLockTimer.current);
        scrollLockTimer.current = null;
      }
    };
  }, [lockScrollSpy, syncScroll]);

  const handleSelect = (href: PublicNavHref) => {
    lockScrollSpy();
    setActiveHref(href);
  };

  return (
    <nav ref={navRef} aria-label="Acceso público" className={cn(
      "flex w-full flex-wrap items-center justify-between gap-x-2 text-xs font-semibold sm:text-sm lg:w-auto lg:justify-start lg:gap-4", className,
    )}>
      {PUBLIC_NAV_ITEMS.map((item) => {
        const isActive = activeHref === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? (item.href === "/" ? "page" : "location") : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              handleSelect(item.href);
              if (item.href === "/") {
                event.preventDefault();
                if (window.location.hash) {
                  window.history.replaceState(null, "", "/");
                }
                const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
                window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
              }
            }}
            className={`inline-flex min-h-11 items-center border-b-2 px-1 no-underline transition-colors hover:text-primary ${isActive ? "border-brand-primary text-primary" : "border-transparent text-muted"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
