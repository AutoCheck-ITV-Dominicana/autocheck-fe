"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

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

export function PublicNav() {
  const [activeHref, setActiveHref] = useState<PublicNavHref>("/");
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Partial<Record<PublicNavHref, HTMLAnchorElement | null>>>({});
  const scrollLockTimer = useRef<number | null>(null);

  const measureIndicator = useCallback((href: PublicNavHref) => {
    const activeEl = linkRefs.current[href];
    if (!activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
    });
  }, []);

  const lockScrollSpy = useCallback(() => {
    if (scrollLockTimer.current !== null) {
      window.clearTimeout(scrollLockTimer.current);
    }
    scrollLockTimer.current = window.setTimeout(() => {
      scrollLockTimer.current = null;
    }, 750);
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const initial = resolveInitialHref();
      setActiveHref(initial);
      measureIndicator(initial);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [measureIndicator]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      measureIndicator(activeHref);
    });
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === "undefined") {
      return () => window.cancelAnimationFrame(frameId);
    }
    const observer = new ResizeObserver(() => measureIndicator(activeHref));
    observer.observe(navEl);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [activeHref, measureIndicator]);

  useEffect(() => {
    const handleHashChange = () => {
      const next = resolveInitialHref();
      lockScrollSpy();
      setActiveHref(next);
    };

    const handleScroll = () => {
      if (scrollLockTimer.current !== null) return;
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 24) {
        setActiveHref("#contacto");
        return;
      }
      const threshold = 160;
      for (const item of [...PUBLIC_NAV_ITEMS].reverse()) {
        if (!item.sectionId) continue;
        const el = document.getElementById(item.sectionId);
        if (el && el.getBoundingClientRect().top <= threshold) {
          setActiveHref(item.href);
          return;
        }
      }
      setActiveHref("/");
    };

    window.addEventListener("hashchange", handleHashChange);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      window.removeEventListener("scroll", handleScroll);
      if (scrollLockTimer.current !== null) {
        window.clearTimeout(scrollLockTimer.current);
        scrollLockTimer.current = null;
      }
    };
  }, [lockScrollSpy]);

  const handleSelect = (href: PublicNavHref) => {
    lockScrollSpy();
    setActiveHref(href);
  };

  return (
    <nav ref={navRef} aria-label="Acceso público" className="relative hidden items-center gap-6 text-sm font-semibold md:flex">
      {PUBLIC_NAV_ITEMS.map((item) => {
        const isActive = activeHref === item.href;
        const borderClass = indicator ? "border-transparent" : isActive ? "border-brand-primary" : "border-transparent";
        return (
          <Link
            key={item.href}
            ref={(el) => {
              linkRefs.current[item.href] = el;
            }}
            href={item.href}
            aria-current={isActive ? (item.href === "/" ? "page" : "location") : undefined}
            onClick={(event) => {
              handleSelect(item.href);
              if (item.href === "/") {
                event.preventDefault();
                if (window.location.hash) {
                  window.history.replaceState(null, "", "/");
                }
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className={`border-b-2 pb-1 no-underline transition-colors hover:text-primary ${borderClass} ${isActive ? "text-primary" : "text-muted"}`}
          >
            {item.label}
          </Link>
        );
      })}
      {indicator && (
        <span
          aria-hidden="true"
          style={{ left: indicator.left, width: indicator.width }}
          className="pointer-events-none absolute bottom-0 h-0.5 rounded-full bg-brand-primary transition-[left,width] duration-200 ease-out"
        />
      )}
    </nav>
  );
}
