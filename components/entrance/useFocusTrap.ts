"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside `ref` while active, makes the rest of the page
 * inert, and restores focus to the previously focused element on deactivate.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, inertTargetId = "vc-site") {
  useEffect(() => {
    if (!active) return;
    const container = ref.current;
    if (!container) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const inertTarget = document.getElementById(inertTargetId);
    inertTarget?.setAttribute("inert", "");
    inertTarget?.setAttribute("aria-hidden", "true");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (n) => !n.hasAttribute("inert") && n.offsetParent !== null,
      );
      if (nodes.length === 0) {
        e.preventDefault();
        container.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !container.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      inertTarget?.removeAttribute("inert");
      inertTarget?.removeAttribute("aria-hidden");
      document.body.style.overflow = prevOverflow;
      // Restore focus to the trigger, or to the main heading for first-time visitors.
      const fallback = document.querySelector<HTMLElement>("#main-content h1, #main-content");
      const target = previouslyFocused && document.contains(previouslyFocused) && previouslyFocused !== document.body ? previouslyFocused : fallback;
      if (target) {
        if (!target.hasAttribute("tabindex") && !target.matches(FOCUSABLE)) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: false });
      }
    };
  }, [ref, active, inertTargetId]);
}
