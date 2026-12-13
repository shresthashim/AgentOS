"use client";

import Lenis from "lenis";

/**
 * One Lenis instance for the page. It runs its own frame loop until the shared 3D
 * canvas takes over driving it (see components/three/stage.tsx): then the scroll
 * position is updated in the same frame, just before the canvas reads where each
 * scene sits, so 3D views never trail the page.
 */
let lenis: Lenis | null = null;
let externalDrivers = 0;

export function getLenis() {
  return lenis;
}

/** Hand the frame loop to someone else; call the returned function to take it back. */
export function driveExternally(): () => void {
  externalDrivers += 1;
  return () => {
    externalDrivers -= 1;
  };
}

const HEADER_OFFSET = 80;

export function startSmoothScroll(): () => void {
  if (lenis || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const instance = new Lenis({ autoRaf: false, lerp: 0.09, wheelMultiplier: 1, allowNestedScroll: true });
  lenis = instance;

  let frame = 0;
  const loop = (time: number) => {
    if (externalDrivers === 0) instance.raf(time);
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  // In-page links glide instead of jumping. The address and focus still move, so
  // the result is the same as a native jump. Links marked data-native-anchor
  // (the skip link) keep the browser's own behaviour.
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest?.("a[href^='#']");
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("data-native-anchor")) return;
    const hash = link.getAttribute("href")!;
    const target = hash === "#" || hash === "#top" ? document.body : document.querySelector(hash);
    if (!target) return;
    event.preventDefault();
    history.pushState(null, "", hash);
    instance.scrollTo(target === document.body ? 0 : (target as HTMLElement), {
      offset: -HEADER_OFFSET,
      onComplete: () => {
        if (target instanceof HTMLElement && target !== document.body) {
          if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        }
      },
    });
  };
  document.addEventListener("click", onClick);

  return () => {
    document.removeEventListener("click", onClick);
    cancelAnimationFrame(frame);
    instance.destroy();
    lenis = null;
  };
}
