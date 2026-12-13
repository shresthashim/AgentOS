"use client";

import { useEffect } from "react";
import { startSmoothScroll } from "@/lib/smooth-scroll";

/** Smooth, weighted scrolling. Off for people who prefer reduced motion. */
export function SmoothScroll() {
  useEffect(() => startSmoothScroll(), []);
  return null;
}
