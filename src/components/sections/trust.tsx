"use client";

import { Ban, Check, History, KeyRound, Lock, RotateCcw, ShieldCheck, Timer, Users } from "lucide-react";
import { AnimatePresence, motion, useInView } from "motion/react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion-safe";
import { useWebGL } from "@/lib/webgl";

const ApprovalGate = dynamic(() => import("./approval-gate"), { ssr: false });

const RUN = [
  { time: "9:00:00", text: "Started on schedule" },
  { time: "9:00:02", text: "Read 214 rows from Weekly sales" },
  { time: "9:00:09", text: "AI wrote the summary" },
  { time: "9:04:31", text: "Approved by Sam", done: true },
  { time: "9:04:32", text: "Email sent to sales-team", done: true },
];

/**
 * A bento tile. A soft cobalt light follows the pointer across it and catches
 * its border; the small product picture lifts toward you on hover.
 */
function Tile({ icon: Icon, title, text, className, open, children }: {
  icon: typeof History;
  title: string;
  text: string;
  className?: string;
  /** Leave the picture area clear, so a 3D scene behind the page shows through. */
  open?: boolean;
  children: ReactNode;
}) {
  const tile = useRef<HTMLElement>(null);
  const move = (event: PointerEvent<HTMLElement>) => {
    const el = tile.current;
    if (!el || event.pointerType === "touch") return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    el.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };
  return (
    <article
      ref={tile}
      onPointerMove={move}
      className={`lit-edge group relative flex flex-col overflow-hidden rounded-[1.75rem] border border-line ${open ? "" : "reveal-3d bg-surface"} ${className ?? ""}`}
    >
      {/* Pointer light: a wash over the tile and a brighter trace on its border. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(420px_circle_at_var(--mx,50%)_var(--my,0%),color-mix(in_srgb,var(--cobalt)_8%,transparent),transparent_70%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] p-px opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(240px_circle_at_var(--mx,50%)_var(--my,0%),color-mix(in_srgb,var(--cobalt-ink)_60%,transparent),transparent_70%)] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]"
      />
      <div
        className={`relative flex flex-1 items-center justify-center border-b border-line p-6 sm:p-8 ${
          open ? "bg-[radial-gradient(var(--dots)_1.2px,transparent_1.2px)] [background-size:22px_22px]" : "dot-canvas"
        }`}
      >
        {open ? null : (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(closest-side,transparent_45%,var(--canvas))]" />
        )}
        <div className="relative flex w-full justify-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1">
          {children}
        </div>
      </div>
      <div className="relative bg-surface p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas text-cobalt-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]">
            <Icon size={17} aria-hidden="true" />
          </span>
          <h3 className="heading text-xl">{title}</h3>
        </div>
        <p className="mt-3 text-[15px] text-ink-muted">{text}</p>
      </div>
    </article>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const RUN_DAYS = [0, 2, 4];

/** The week with Monday, Wednesday and Friday chosen; the next run steps through them. */
function Schedule({ live }: { live: boolean }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setStep((n) => (n + 1) % RUN_DAYS.length), 1800);
    return () => window.clearInterval(id);
  }, [live]);
  const next = RUN_DAYS[step]!;
  return (
    <div className="w-full max-w-[16rem] rounded-2xl border border-line bg-surface p-4 shadow-[0_18px_36px_-24px_rgb(var(--shadow)/0.6)]">
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold">
        {DAYS.map((day, i) => {
          const on = RUN_DAYS.includes(i);
          return (
            <span
              key={day}
              className={`flex aspect-square items-center justify-center rounded-lg transition-shadow duration-300 ${
                on ? "bg-cobalt text-white" : "bg-canvas text-ink-faint"
              } ${i === next ? "ring-2 ring-cobalt-ink ring-offset-2 ring-offset-surface" : ""}`}
            >
              {day[0]}
            </span>
          );
        })}
      </div>
      <p className="label-mono mt-3.5 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
        Next run
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={next}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="text-ink"
          >
            {DAYS[next]} 9:00
          </motion.span>
        </AnimatePresence>
        <span className="text-ink-faint">London</span>
      </p>
    </div>
  );
}

/** What makes it safe to leave running, each with a small piece of the product. */
export function Trust() {
  const grid = useRef<HTMLDivElement>(null);
  // On phones the grid is several screens tall, so wait for its top, not a share of it.
  const seen = useInView(grid, { once: true, margin: "0px 0px -20% 0px" });
  const reduced = useReducedMotionSafe();
  const webgl = useWebGL();
  const { resolvedTheme } = useTheme();
  // Reduced motion is only known after hydration, so it must still animate to visible, instantly.
  const show = (i: number) => ({
    initial: { opacity: 0, x: -8 },
    animate: seen || reduced ? { opacity: 1, x: 0 } : {},
    transition: reduced ? { duration: 0 } : { delay: 0.2 + i * 0.25 },
  });

  return (
    <section aria-labelledby="trust-title" className="py-24 sm:py-32">
      <div className="wrap">
        <div className="reveal-3d max-w-[42rem]">
          <h2 id="trust-title" className="heading text-[length:clamp(2rem,1.3rem+2.4vw,3.1rem)]">
            Safe to leave running
          </h2>
          <p className="lede mt-4 text-ink-muted">
            Know what ran, who approved it, and what it can touch.
          </p>
        </div>

        <div ref={grid} className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-6">
          <Tile
            icon={ShieldCheck}
            title="Review outgoing actions"
            text="Messages and changes wait for an Owner. Unanswered requests expire."
            className="md:col-span-2 lg:col-span-6"
            open={Boolean(webgl)}
          >
            <div className="grid w-full grid-cols-[minmax(0,1fr)] items-center gap-6 text-left lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <ul className="w-full max-w-sm space-y-2.5">
              {[
                { text: "Email to maria@harbourcafe…", state: "done" },
                { text: "Post in #sales-updates", state: "wait" },
                { text: "Invite for Thursday 10:00", state: "wait" },
              ].map((item, i) => (
                <motion.li
                  key={item.text}
                  {...show(i)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm"
                >
                  <span className="truncate">{item.text}</span>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      item.state === "done" ? "bg-done-tint text-done-ink" : "bg-wait-tint text-wait-ink"
                    }`}
                  >
                    {item.state === "done" ? <Check size={12} aria-hidden="true" /> : null}
                    {item.state === "done" ? "Approved" : "Waiting"}
                  </span>
                </motion.li>
              ))}
            </ul>
            {webgl ? (
              <ApprovalGate
                className="pointer-events-none h-[280px] w-full sm:h-[360px]"
                dark={resolvedTheme === "dark"}
                reduced={reduced}
              />
            ) : null}
            </div>
          </Tile>

          <Tile
            icon={History}
            title="A record of every run"
            text="Every step and every approval, in order."
            className="lg:col-span-3"
          >
            <ol className="w-full max-w-sm space-y-2.5 rounded-2xl border border-line bg-surface p-4 text-sm shadow-[0_18px_36px_-24px_rgb(var(--shadow)/0.6)]">
              {RUN.map((line, i) => (
                <motion.li key={line.time} {...show(i)} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
                  <span className="label-mono text-xs text-ink-faint">{line.time}</span>
                  <span className={`flex min-w-0 items-center gap-2.5 ${line.done ? "font-medium text-done-ink" : ""}`}>
                    <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${line.done ? "bg-done" : "bg-cobalt-ink"}`} />
                    <span className="truncate">{line.text}</span>
                  </span>
                </motion.li>
              ))}
            </ol>
          </Tile>

          <Tile
            icon={KeyRound}
            title="Access you choose, kept encrypted"
            text="Each connection reaches only what you allow."
            className="lg:col-span-3"
          >
            <div className="w-full max-w-md">
              <ul className="flex flex-wrap justify-center gap-2">
                {["Send from sales-team@", "Weekly sales sheet", "#sales-updates", "Team calendar", "Product roadmap page"].map((item) => (
                  <li key={item} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
                    <Lock size={13} className="text-cobalt-ink" aria-hidden="true" />
                    {item}
                  </li>
                ))}
                <li className="inline-flex items-center gap-2 rounded-full border border-dashed border-line-strong px-3.5 py-1.5 text-sm text-ink-faint">
                  <Ban size={13} aria-hidden="true" />
                  <span className="line-through decoration-line-strong">Everything else</span>
                </li>
              </ul>
              <p className="label-mono mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-faint">
                <KeyRound size={13} aria-hidden="true" className="text-cobalt-ink" />
                Credentials stored encrypted
              </p>
            </div>
          </Tile>

          <Tile icon={Timer} title="On your schedule" text="Daily, weekly, chosen days, or on change." className="lg:col-span-2">
            <Schedule live={seen && !reduced} />
          </Tile>

          <Tile icon={RotateCcw} title="Undo with versions" text="Publish when ready. Roll back any time." className="lg:col-span-2">
            <div className="relative w-full max-w-[16rem]">
              <span aria-hidden="true" className="absolute inset-x-[22px] top-[21px] h-0.5 rounded-full bg-line-strong" />
              <motion.span
                aria-hidden="true"
                initial={reduced ? false : { scaleX: 0 }}
                animate={seen || reduced ? { scaleX: 1 } : {}}
                transition={{ duration: 1.2, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-x-[22px] top-[21px] h-0.5 origin-left rounded-full bg-cobalt"
              />
              <ol className="relative flex items-start justify-between">
                {[
                  { v: "v1", note: "Mar 2" },
                  { v: "v2", note: "Mar 9" },
                  { v: "v3", note: "Live" },
                ].map((item, i) => (
                  <li key={item.v} className="flex flex-col items-center gap-2">
                    <span
                      className={`flex size-11 items-center justify-center rounded-full border-2 font-mono text-sm font-medium ${
                        i === 2
                          ? "border-cobalt bg-cobalt text-white shadow-[0_0_0_6px_color-mix(in_srgb,var(--cobalt)_18%,transparent)]"
                          : "border-line-strong bg-surface text-ink-muted"
                      }`}
                    >
                      {item.v}
                    </span>
                    <span className={`label-mono text-xs ${i === 2 ? "text-cobalt-ink" : "text-ink-faint"}`}>{item.note}</span>
                  </li>
                ))}
              </ol>
            </div>
          </Tile>

          <Tile icon={Users} title="Roles for everyone" text="Who builds, who approves, who only looks." className="lg:col-span-2">
            <ul className="w-full max-w-[16rem] space-y-2 text-sm">
              {[
                { name: "Sam", role: "Approves", avatar: "bg-cobalt text-white", pill: "bg-cobalt-tint text-cobalt-ink" },
                { name: "Dana", role: "Builds", avatar: "bg-line-strong text-ink", pill: "border border-line text-ink-muted" },
                { name: "Lee", role: "Views", avatar: "border border-line-strong bg-canvas text-ink-muted", pill: "text-ink-faint" },
              ].map((p) => (
                <li key={p.name} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${p.avatar}`}>
                    {p.name[0]}
                  </span>
                  <span className="flex-1 font-medium">{p.name}</span>
                  <span className={`label-mono inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${p.pill}`}>
                    {p.role === "Approves" ? <ShieldCheck size={12} aria-hidden="true" /> : null}
                    {p.role}
                  </span>
                </li>
              ))}
            </ul>
          </Tile>

        </div>
      </div>
    </section>
  );
}
