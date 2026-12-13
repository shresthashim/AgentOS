<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Design brief

AgentOS landing is dark-first and premium: near-black base, cobalt as the only accent, amber and green only for approval states. Depth comes from light, perspective and motion, not decoration: no purple gradients, gradient text, emoji or pulsing badges. 3D uses one shared R3F canvas, keeps the WebGL and reduced-motion fallbacks, caps pixel ratio at 1.75 and drops effects on weak devices. All text stays in the DOM. Check contrast at WCAG AA and take Playwright screenshots in both themes before calling work done.

- The shared canvas lives in `src/components/three/stage.tsx`, fixed behind the page (`z-index: -1`). Scenes render into it through drei `<View>`, so the area a scene draws into must have no opaque background.
- Smooth scrolling (Lenis, `src/lib/smooth-scroll.ts`) is driven from the R3F loop when the canvas is mounted, so views never lag the DOM.
