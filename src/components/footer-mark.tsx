"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion-safe";
import { useWebGL } from "@/lib/webgl";

const FooterMarkScene = dynamic(() => import("./footer-mark-scene"), { ssr: false });

/** The flat name, large, with the wire running through it. */
function FlatMark() {
  return (
    <div className="relative">
      <div className="wrap pb-6 pt-2">
        <svg viewBox="0 0 1000 232" className="block h-auto w-full text-line">
          <text
            x="0"
            y="168"
            textLength="1000"
            lengthAdjust="spacingAndGlyphs"
            className="fill-current font-display font-semibold"
            style={{ fontSize: 214, letterSpacing: "-0.06em" }}
          >
            AgentOS
          </text>
        </svg>
      </div>
      <div className="absolute inset-x-0 top-[44%] flex items-center">
        <span className="absolute inset-x-0 h-px bg-line-strong" />
        <svg viewBox="0 0 1000 4" preserveAspectRatio="none" className="absolute inset-x-0 h-1 w-full">
          <line x1="0" y1="2" x2="1000" y2="2" pathLength={100} className="wire-flow stroke-cobalt" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {[12, 38, 64, 88].map((x) => (
          <span
            key={x}
            className="absolute size-3 -translate-x-1/2 rounded-full border-2 border-cobalt bg-surface"
            style={{ left: `${x}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The page's last picture: the name in 3D, standing up as the footer arrives,
 * on a dark floor with the wire running through it. Flat without WebGL.
 */
export function FooterMark() {
  const webgl = useWebGL();
  const reduced = useReducedMotionSafe();
  const { resolvedTheme } = useTheme();
  if (!webgl) return <FlatMark />;
  return (
    <div className="wrap">
      <FooterMarkScene className="pointer-events-none relative aspect-[1000/330] w-full" dark={resolvedTheme === "dark"} reduced={reduced} />
    </div>
  );
}
