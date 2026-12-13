"use client";

import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { BrandMark } from "@/components/brand";
import { APP_URL } from "@/lib/site";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion-safe";
import { useMediaQuery, useWebGL } from "@/lib/webgl";

const CtaScene = dynamic(() => import("./cta-scene"), { ssr: false });

/** App tiles around the panel's edges, wired to AgentOS behind the headline (the flat version). */
const TILES = [
  { slug: "gmail", x: 9, y: 24 },
  { slug: "googlesheets", x: 6, y: 68 },
  { slug: "slack", x: 22, y: 88 },
  { slug: "notion", x: 91, y: 22 },
  { slug: "googlecalendar", x: 94, y: 64 },
  { slug: "github", x: 79, y: 88 },
  { slug: "todoist", x: 80, y: 8 },
];
const SLUGS = TILES.map((t) => t.slug);

/** The same picture flat, without WebGL. */
function FlatTiles() {
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {TILES.map((t, i) => (
          <g key={t.slug}>
            <path d={`M${t.x} ${t.y} C 50 ${t.y}, 50 ${t.y}, 50 50`} fill="none" className="stroke-line-strong" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
            <path
              d={`M${t.x} ${t.y} C 50 ${t.y}, 50 ${t.y}, 50 50`}
              fill="none"
              stroke="var(--cobalt-ink)"
              strokeWidth="2"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="wire-flow-px"
              style={{ animationDelay: `${i * 0.45}s` }}
            />
          </g>
        ))}
      </svg>
      {TILES.map((t) => (
        <span
          key={t.slug}
          aria-hidden="true"
          className="absolute flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border border-line bg-[#f4f6fd] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.8)]"
          style={{ left: `${t.x}%`, top: `${t.y}%` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/apps/${t.slug}.svg`} alt="" width={26} height={26} className="size-[26px] [filter:none]!" />
        </span>
      ))}
    </>
  );
}

export function Cta() {
  const webgl = useWebGL();
  const wide = useMediaQuery("(min-width: 768px)");
  const reduced = useReducedMotionSafe();
  const { resolvedTheme } = useTheme();

  return (
    <section aria-labelledby="cta-title" className="py-20 sm:py-28">
      <div className="wrap">
        <div className="lit-edge relative overflow-hidden rounded-[2.25rem] border border-line px-5 py-28 text-center sm:px-12 sm:py-32">
          {webgl ? null : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(var(--dots)_1.3px,transparent_1.3px)] [background-size:24px_24px] [mask-image:radial-gradient(75%_85%_at_50%_50%,black,transparent)]"
            />
          )}
          {webgl ? (
            <CtaScene
              className="pointer-events-none absolute inset-0"
              slugs={SLUGS}
              dark={resolvedTheme === "dark"}
              reduced={reduced}
            />
          ) : webgl === false && wide ? (
            <div className="absolute inset-0">
              <FlatTiles />
            </div>
          ) : null}

          {/* Frosted glass: the orbit and the AgentOS core show through it, softened. */}
          <div className="glass relative mx-auto max-w-[40rem] rounded-[2rem] border border-line/60 px-2 py-6 sm:dark:bg-[color-mix(in_srgb,var(--canvas)_52%,transparent)] sm:px-6">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-cobalt text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_20px_50px_-15px_rgb(74_103_226/0.8)]">
              <BrandMark size={30} />
            </span>
            <h2 id="cta-title" className="display mx-auto mt-7 max-w-[15ch] text-[length:clamp(2.3rem,1.3rem+3.6vw,4.4rem)]">
              Put your weekly busywork on autopilot
            </h2>
            <p className="lede mx-auto mt-5 max-w-[42ch] text-ink-muted">
              Start from a template, connect one app and run it on your own
              data.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a href={APP_URL} className="btn btn-primary">
                Get started
              </a>
              <a href="#templates" className="btn btn-secondary">
                Browse templates
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
