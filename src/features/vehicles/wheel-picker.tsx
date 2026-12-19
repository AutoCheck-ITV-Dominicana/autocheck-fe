"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/components/ui/classes";

const ITEM_HEIGHT = 36;

export type WheelOption = {
  value: string;
  label: string;
};

export function WheelPicker({
  id,
  name,
  ariaLabel,
  upLabel,
  downLabel,
  options,
  value,
  onChange,
  onBlur,
  disabled = false,
  numeric = false,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  emptyLabel = "Sin opciones disponibles",
}: {
  id: string;
  name?: string;
  ariaLabel: string;
  upLabel: string;
  downLabel: string;
  options: readonly WheelOption[];
  value: string;
  onChange(value: string): void;
  onBlur?(): void;
  disabled?: boolean;
  numeric?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  emptyLabel?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const lockTimerRef = useRef<number | null>(null);
  const targetIndexRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  const lastIndexRef = useRef<number | null>(null);

  const matchedIndex = options.findIndex((item) => item.value === value);
  const activeIndex = matchedIndex >= 0 ? matchedIndex : 0;
  const activeOption = options[activeIndex];

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const clearTimers = () => {
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
  };

  const scrollToIndex = (index: number, behavior: ScrollBehavior) => {
    const el = scrollRef.current;
    if (!el) return;
    const top = index * ITEM_HEIGHT;
    if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    targetIndexRef.current = index;
    lastIndexRef.current = index;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({ top, behavior });
    } else {
      el.scrollTop = top;
    }
    lockTimerRef.current = window.setTimeout(() => {
      targetIndexRef.current = null;
      lockTimerRef.current = null;
    }, behavior === "smooth" ? 450 : 60);
  };

  useEffect(() => {
    clearTimers();
    targetIndexRef.current = null;
    lastIndexRef.current = null;
    return clearTimers;
  }, [options, disabled]);

  useEffect(() => {
    if (options.length === 0) {
      lastIndexRef.current = null;
      return;
    }
    if (lastIndexRef.current === activeIndex) return;
    const behavior: ScrollBehavior = lastIndexRef.current === null ? "auto" : "smooth";
    scrollToIndex(activeIndex, behavior);
  }, [activeIndex, options, disabled]);

  const stepTo = (nextIndex: number) => {
    if (disabled || options.length === 0) return;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
    const clamped = Math.min(options.length - 1, Math.max(0, nextIndex));
    const nextOption = options[clamped];
    if (!nextOption) return;
    scrollToIndex(clamped, "smooth");
    if (nextOption.value !== valueRef.current) {
      valueRef.current = nextOption.value;
      onChange(nextOption.value);
    }
  };

  const currentIndex = () => {
    const idx = options.findIndex((item) => item.value === valueRef.current);
    return idx >= 0 ? idx : activeIndex;
  };

  const releaseProgrammaticLock = () => {
    if (targetIndexRef.current !== null) {
      targetIndexRef.current = null;
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
    }
  };

  const handleScroll = () => {
    if (disabled || options.length === 0) return;
    const el = scrollRef.current;
    if (!el) return;
    if (targetIndexRef.current !== null) {
      if (Math.abs(el.scrollTop - targetIndexRef.current * ITEM_HEIGHT) <= 2) {
        releaseProgrammaticLock();
      }
      return;
    }
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const container = scrollRef.current;
      if (!container || targetIndexRef.current !== null) return;
      const index = Math.min(options.length - 1, Math.max(0, Math.round(container.scrollTop / ITEM_HEIGHT)));
      lastIndexRef.current = index;
      const nextOption = options[index];
      if (nextOption && nextOption.value !== valueRef.current) {
        valueRef.current = nextOption.value;
        onChange(nextOption.value);
      }
    }, 80);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || options.length === 0) return;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      stepTo(currentIndex() - 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      stepTo(currentIndex() + 1);
    } else if (event.key === "PageUp") {
      event.preventDefault();
      stepTo(currentIndex() - 5);
    } else if (event.key === "PageDown") {
      event.preventDefault();
      stepTo(currentIndex() + 5);
    } else if (event.key === "Home") {
      event.preventDefault();
      stepTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      stepTo(options.length - 1);
    }
  };

  if (options.length === 0) {
    return (
      <div
        id={id}
        aria-disabled="true"
        className="flex min-h-12 items-center rounded-control border border-subtle bg-surface-soft px-3.5 text-sm text-subtle"
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex items-center overflow-hidden rounded-control border bg-surface-elevated shadow-xs transition-colors focus-within:border-brand-primary",
        ariaInvalid ? "border-status-rejected" : "border-border-control",
        disabled && "bg-surface-soft opacity-65",
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute right-10 left-0 top-0 z-30 h-9 bg-linear-to-b from-surface-elevated via-surface-elevated/80 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-12 left-2.5 top-1/2 z-0 h-9 -translate-y-1/2 rounded-control border border-brand-primary/25 bg-surface-soft/80"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-10 left-0 bottom-0 z-30 h-9 bg-linear-to-t from-surface-elevated via-surface-elevated/80 to-transparent"
      />

      <div
        ref={scrollRef}
        id={id}
        data-name={name}
        role="spinbutton"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-valuenow={numeric ? Number(activeOption.value) : activeIndex}
        aria-valuemin={numeric ? Math.min(...options.map((item) => Number(item.value))) : 0}
        aria-valuemax={numeric ? Math.max(...options.map((item) => Number(item.value))) : options.length - 1}
        aria-valuetext={activeOption?.label ?? ""}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-disabled={disabled || undefined}
        onScroll={handleScroll}
        onWheel={releaseProgrammaticLock}
        onPointerDown={releaseProgrammaticLock}
        onTouchStart={releaseProgrammaticLock}
        onBlur={onBlur}
        onKeyDown={handleKeyDown}
        className="relative z-20 h-[108px] flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-primary [&::-webkit-scrollbar]:hidden"
        style={{ paddingTop: ITEM_HEIGHT, paddingBottom: ITEM_HEIGHT }}
      >
        {options.map((option, index) => {
          const isSelected = index === activeIndex;
          return (
            <button
              key={`${option.value}-${index}`}
              type="button"
              tabIndex={-1}
              aria-hidden={!isSelected}
              disabled={disabled}
              onClick={() => stepTo(index)}
              className={cn(
                "flex h-9 w-full cursor-pointer snap-center items-center justify-center truncate px-3 tabular-nums transition-colors select-none",
                isSelected
                  ? "text-sm font-bold text-brand-primary"
                  : "text-xs font-medium text-subtle hover:text-primary",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="relative z-40 flex flex-col items-center justify-center gap-1 pr-2">
        <button
          type="button"
          aria-label={upLabel}
          disabled={disabled || activeIndex <= 0}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            stepTo(currentIndex() - 1);
          }}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-border-soft bg-surface-elevated text-muted shadow-xs transition-colors hover:border-brand-primary/40 hover:bg-surface-soft hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronUp className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={downLabel}
          disabled={disabled || activeIndex >= options.length - 1}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            stepTo(currentIndex() + 1);
          }}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-border-soft bg-surface-elevated text-muted shadow-xs transition-colors hover:border-brand-primary/40 hover:bg-surface-soft hover:text-brand-primary disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronDown className="size-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
