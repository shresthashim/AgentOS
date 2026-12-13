"use client";

import { useSyncExternalStore } from "react";

/**
 * How much the 3D scenes may spend. "high" adds image-based lighting, floating
 * dust and reflections; "low" keeps the scenes but drops those. Starts from what
 * the device reports and steps down if the frame rate drops.
 */
export type Tier = "high" | "low";

function initialTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  const smallTouch = window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
  return cores <= 4 || memory <= 4 || smallTouch ? "low" : "high";
}

let tier: Tier | undefined;
const listeners = new Set<() => void>();
const getTier = () => (tier ??= initialTier());

export function lowerTier() {
  if (getTier() === "low") return;
  tier = "low";
  listeners.forEach((listener) => listener());
}

export function useTier(): Tier {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getTier,
    () => "low",
  );
}

/**
 * The pointer across the whole window, from -1 to 1. The shared canvas sits behind
 * the page and receives no events, so scenes read this instead.
 */
export const pointer = { x: 0, y: 0 };
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
    },
    { passive: true },
  );
}
