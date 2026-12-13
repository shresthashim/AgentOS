"use client";

import { useSyncExternalStore } from "react";

let support: boolean | undefined;
function detect() {
  if (support === undefined) {
    try {
      const canvas = document.createElement("canvas");
      support = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
      support = false;
    }
  }
  return support;
}
const noSubscribe = () => () => {};

/** Whether the browser can draw WebGL: null during the server render and hydration. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore(noSubscribe, detect, () => null);
}

/** A media query as state, false on the server. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
