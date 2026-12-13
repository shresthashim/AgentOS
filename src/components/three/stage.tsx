"use client";

import { PerformanceMonitor, View } from "@react-three/drei";
import { addEffect, Canvas, useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { driveExternally, getLenis } from "@/lib/smooth-scroll";
import { lowerTier, useTier } from "./quality";

/** Wipes the whole canvas once per frame, before any view draws into its own box. */
function ClearEachFrame() {
  useFrame(({ gl }) => {
    gl.setScissorTest(false);
    gl.clear(true, true, true);
  }, 1);
  return null;
}

/** Scroll first, then draw: Lenis moves the page in the canvas's own frame. */
function useDriveSmoothScroll() {
  useEffect(() => {
    const release = driveExternally();
    const remove = addEffect((time) => {
      getLenis()?.raf(time);
    });
    return () => {
      remove();
      release();
    };
  }, []);
}

/**
 * The one WebGL canvas on the page. It is fixed behind everything (z-index -1, so
 * every section paints above it) and each 3D scene draws into the box of its own
 * <View> element. Areas that show a scene keep their background transparent.
 */
export default function Stage() {
  const tier = useTier();
  useDriveSmoothScroll();
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, tier === "high" ? 1.75 : 1.25]}
      flat
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100lvh",
        zIndex: -1,
        pointerEvents: "none",
      }}
    >
      <PerformanceMonitor onDecline={lowerTier} flipflops={1} />
      <ClearEachFrame />
      <View.Port />
    </Canvas>
  );
}
