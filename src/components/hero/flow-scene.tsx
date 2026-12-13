"use client";

import { PerspectiveCamera, RoundedBox, Sparkles, View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type { FlowStep } from "@/lib/site";
import { pointer, useTier } from "@/components/three/quality";
import { SCENE, Studio, useDotTexture, useRadial } from "@/components/three/studio";
import { drawFace, type FaceState } from "./node-face";

const CARD = { w: 2.7, h: 1.27, d: 0.22 };
const GAP = 3.35;
const GAP_V = 1.85;
const FLOOR_Y = -1.6;
const SEGMENT_SECONDS = 0.85;
const APPROVAL_HOLD = 1.5;
const END_HOLD = 1.6;
const TUBE = { segments: 64, radial: 8 };

type Props = { steps: FlowStep[]; flowKey: string; reduced: boolean; dark: boolean; active: boolean };

const PALETTE = {
  light: {
    card: "#ffffff",
    roughness: 0.42,
    wire: "#c6ccdc",
    lit: "#3454bf",
    dots: [140, 150, 185, 0.55],
    shadow: "16,22,47",
    shadowOpacity: 0.32,
    pulse: "#3454bf",
    pool: "52,84,191",
    poolOpacity: 0.12,
    sparkle: "#3454bf",
    hit: "#3454bf",
    wait: "#f0a92e",
    done: "#1f9a60",
  },
  dark: {
    card: "#10131d",
    roughness: 0.32,
    wire: "#252b3c",
    lit: "#6f8bff",
    dots: [74, 84, 120, 0.6],
    shadow: "0,0,0",
    shadowOpacity: 0.9,
    pulse: "#a9baff",
    pool: "74,103,226",
    poolOpacity: 0.26,
    sparkle: "#9fb2ff",
    hit: "#4a67e2",
    wait: "#f0a92e",
    done: "#3fbf7f",
  },
} as const;

/** Left to right on wide screens, staggered in depth; top to bottom on narrow ones. */
function layout(count: number, vertical: boolean) {
  if (vertical) {
    const top = ((count - 1) * GAP_V) / 2;
    return Array.from({ length: count }, (_, i) => new THREE.Vector3(i % 2 ? 0.5 : -0.5, top - i * GAP_V, 0));
  }
  const start = -((count - 1) * GAP) / 2;
  return Array.from(
    { length: count },
    (_, i) => new THREE.Vector3(start + i * GAP, i % 2 ? -0.3 : 0.3, i % 2 ? -0.55 : 0.35),
  );
}

function wire(from: THREE.Vector3, to: THREE.Vector3, vertical: boolean) {
  const a = vertical
    ? new THREE.Vector3(from.x, from.y - CARD.h / 2, from.z)
    : new THREE.Vector3(from.x + CARD.w / 2, from.y, from.z);
  const b = vertical
    ? new THREE.Vector3(to.x, to.y + CARD.h / 2, to.z)
    : new THREE.Vector3(to.x - CARD.w / 2, to.y, to.z);
  const pull = vertical
    ? new THREE.Vector3(0, (b.y - a.y) * 0.55, 0)
    : new THREE.Vector3((b.x - a.x) * 0.55, 0, 0);
  return new THREE.CubicBezierCurve3(a, a.clone().add(pull), b.clone().sub(pull), b);
}

/** Frames the flow, leans with the pointer and rises as the page scrolls away. */
function Rig({ span, tall, vertical, reduced }: { span: number; tall: number; vertical: boolean; reduced: boolean }) {
  const look = useMemo(() => new THREE.Vector3(), []);
  const eased = useRef({ x: 0, y: 0, scroll: 0 });
  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    const fog = state.scene.fog;
    const dt = Math.min(delta, 0.05);
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = camera.aspect || 1;
    const distance = Math.max(span / (2 * half * aspect), tall / (2 * half)) * 1.06;
    const scroll = THREE.MathUtils.clamp(window.scrollY / Math.max(window.innerHeight, 1), 0, 1);
    const e = eased.current;
    const k = 1 - Math.exp(-dt * 2.6);
    e.x += ((reduced ? 0 : pointer.x) - e.x) * k;
    e.y += ((reduced ? 0 : pointer.y) - e.y) * k;
    e.scroll += ((reduced ? 0 : scroll) - e.scroll) * k;

    const height = vertical ? 0.04 : 0.17;
    camera.position.set(
      e.x * distance * 0.07,
      distance * (height + e.y * 0.025 + e.scroll * 0.16),
      distance * (1 - e.scroll * 0.1),
    );
    look.set(e.x * distance * 0.02, vertical ? 0 : -0.75 - e.scroll * 0.6, 0);
    camera.lookAt(look);
    if (fog instanceof THREE.Fog) {
      fog.near = distance * 0.9;
      fog.far = distance * 1.85;
    }
  });
  return null;
}

function Scene({ steps, flowKey, reduced, dark, active, box }: Props & { box: RefObject<HTMLDivElement | null> }) {
  const colors = dark ? PALETTE.dark : PALETTE.light;
  const tier = useTier();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const anisotropy = gl.capabilities.getMaxAnisotropy();

  const [vertical, setVertical] = useState(() => {
    const rect = box.current?.getBoundingClientRect();
    return rect ? rect.width / Math.max(rect.height, 1) < 1.05 : false;
  });
  const verticalRef = useRef(vertical);

  const positions = useMemo(() => layout(steps.length, vertical), [steps.length, vertical]);
  const curves = useMemo(
    () => positions.slice(0, -1).map((p, i) => wire(p, positions[i + 1]!, vertical)),
    [positions, vertical],
  );
  const wires = useMemo(
    () => curves.map((c) => new THREE.TubeGeometry(c, TUBE.segments, 0.026, TUBE.radial, false)),
    [curves],
  );
  const litWires = useMemo(
    () => curves.map((c) => new THREE.TubeGeometry(c, TUBE.segments, 0.034, TUBE.radial, false)),
    [curves],
  );
  useEffect(
    () => () => {
      wires.forEach((g) => g.dispose());
      litWires.forEach((g) => g.dispose());
    },
    [wires, litWires],
  );

  const glow = useRadial(`rgba(${dark ? SCENE.dark.glow : SCENE.light.glow},1)`, "rgba(0,0,0,0)");
  const shadow = useRadial(`rgba(${colors.shadow},0.5)`, `rgba(${colors.shadow},0)`);
  const pool = useRadial(`rgba(${colors.pool},1)`, `rgba(${colors.pool},0)`, 256);
  const dots = useDotTexture(colors.dots, vertical ? 0.9 : 1.2);

  const approvalIndex = steps.findIndex((s) => s.kind === "Approval");
  // Faces for both themes are drawn up front, so a theme switch swaps them in
  // the same frame as the rest of the page.
  type FaceSet = { list: THREE.Texture[]; approved?: THREE.Texture };
  const [faces, setFaces] = useState<{ key: string; light: FaceSet; dark: FaceSet } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const drawSet = async (isDark: boolean): Promise<FaceSet> => ({
      list: await Promise.all(
        steps.map((s) => drawFace(s, s.kind === "Approval" ? "waiting" : "normal", anisotropy, isDark)),
      ),
      approved:
        approvalIndex >= 0
          ? await drawFace(steps[approvalIndex]!, "approved" as FaceState, anisotropy, isDark)
          : undefined,
    });
    void Promise.all([drawSet(false), drawSet(true)]).then(([light, darkSet]) => {
      if (!cancelled) setFaces({ key: flowKey, light, dark: darkSet });
    });
    return () => {
      cancelled = true;
    };
  }, [steps, flowKey, approvalIndex, anisotropy]);
  const faceSet = faces ? (dark ? faces.dark : faces.light) : null;
  const ready = faces?.key === flowKey;

  const cards = useRef<(THREE.Group | null)[]>([]);
  const bodies = useRef<(THREE.MeshPhysicalMaterial | null)[]>([]);
  const shadows = useRef<(THREE.Mesh | null)[]>([]);
  const lit = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const approvalFace = useRef<THREE.MeshBasicMaterial>(null);
  const pulse = useRef<THREE.Group>(null);
  const shown = useRef(0);
  const clock = useRef({ t: 0, flow: "" });
  const scratch = useMemo(() => new THREE.Vector3(), []);
  const tints = useMemo(
    () => ({ hit: new THREE.Color(colors.hit), wait: new THREE.Color(colors.wait), done: new THREE.Color(colors.done) }),
    [colors.hit, colors.wait, colors.done],
  );

  const travel = curves.length * SEGMENT_SECONDS;
  const hold = approvalIndex > 0 ? APPROVAL_HOLD : 0;
  const cycle = travel + hold + END_HOLD;

  useFrame((state, delta) => {
    // The view's shape decides the layout; it can change as the window resizes.
    const isVertical = camera.aspect < 1.05;
    if (isVertical !== verticalRef.current) {
      verticalRef.current = isVertical;
      setVertical(isVertical);
    }
    if (!active) return;
    const dt = Math.min(delta, 0.05);
    const now = state.clock.elapsedTime;
    if (clock.current.flow !== flowKey) {
      clock.current = { t: 0, flow: flowKey };
      shown.current = 0;
    }
    // Hold the entrance while the opening splash covers the page, so the cards
    // rise in as it lifts away (see components/splash.tsx).
    const live = ready && !document.documentElement.classList.contains("splash-on");
    if (live) shown.current += dt;
    clock.current.t += live ? dt : 0;

    // The run: where the pulse is, and whether the approval has been given.
    const settle = 1 + steps.length * 0.09;
    const time = reduced ? 0 : Math.max(0, clock.current.t - settle) % cycle;
    let progress = time / SEGMENT_SECONDS;
    let approved = reduced;
    let waiting = false;
    const holdStart = approvalIndex * SEGMENT_SECONDS;
    if (!reduced && approvalIndex > 0) {
      if (time >= holdStart && time < holdStart + APPROVAL_HOLD) {
        progress = approvalIndex;
        approved = time > holdStart + APPROVAL_HOLD * 0.55;
        waiting = !approved;
      } else if (time >= holdStart + APPROVAL_HOLD) {
        progress = (time - APPROVAL_HOLD) / SEGMENT_SECONDS;
        approved = true;
      }
    }
    const running = !reduced && ready && clock.current.t > settle;
    const finish = travel + hold;
    const fade = reduced ? 1 : time > finish ? 1 - THREE.MathUtils.smoothstep(time, finish + END_HOLD * 0.35, cycle) : 1;

    // Cards rise in one after another, then float.
    cards.current.forEach((card, i) => {
      if (!card) return;
      const base = positions[i]!;
      const local = reduced ? 1 : THREE.MathUtils.clamp((shown.current - i * 0.1) / 0.6, 0, 1);
      const eased = 1 - Math.pow(1 - local, 3);
      const bob = reduced ? 0 : Math.sin(now * 0.9 + i * 1.3) * 0.05;
      const hit = running ? Math.max(0, 1 - Math.abs(progress - i) * 2.4) : 0;
      card.visible = local > 0;
      card.position.set(base.x, base.y + bob + (1 - eased) * -0.5, base.z + (1 - eased) * -1.2);
      card.scale.setScalar((0.7 + eased * 0.3) * (1 + hit * 0.035));
      card.rotation.y = (1 - eased) * 0.35;

      const body = bodies.current[i];
      if (body) {
        const isApproval = i === approvalIndex && !reduced;
        if (isApproval && waiting) {
          body.emissive.copy(tints.wait);
          body.emissiveIntensity = dark ? 0.16 : 0.1;
        } else if (isApproval && approved && running && time < holdStart + APPROVAL_HOLD + 1.2) {
          body.emissive.copy(tints.done);
          body.emissiveIntensity = (dark ? 0.2 : 0.12) * (1 - (time - holdStart - APPROVAL_HOLD * 0.55) / 1.9);
        } else {
          body.emissive.copy(tints.hit);
          body.emissiveIntensity = hit * (dark ? 0.32 : 0.12);
        }
      }
      const blob = shadows.current[i];
      if (blob) {
        blob.visible = local > 0;
        (blob.material as THREE.MeshBasicMaterial).opacity = colors.shadowOpacity * eased;
      }
    });

    // Wires draw in behind the cards; the part the run has passed through lights up.
    const perStep = TUBE.radial * 6;
    wires.forEach((geometry, i) => {
      const local = reduced ? 1 : THREE.MathUtils.clamp((shown.current - 0.35 - i * 0.1) / 0.55, 0, 1);
      geometry.setDrawRange(0, Math.floor(local * TUBE.segments) * perStep);
      const glowing = reduced ? 1 : running ? THREE.MathUtils.clamp(progress - i, 0, 1) : 0;
      litWires[i]!.setDrawRange(0, Math.floor(glowing * TUBE.segments) * perStep);
      const material = lit.current[i];
      if (material) material.opacity = fade;
    });

    if (approvalFace.current && faceSet?.approved && ready) {
      const want = approved ? faceSet.approved : faceSet.list[approvalIndex]!;
      if (approvalFace.current.map !== want) approvalFace.current.map = want;
    }

    // The pulse of data, carrying its own light across the cards it passes.
    if (pulse.current) {
      const segment = Math.min(Math.floor(progress), curves.length - 1);
      const along = THREE.MathUtils.clamp(progress - segment, 0, 1);
      const visible = running && progress < curves.length;
      pulse.current.visible = visible;
      if (visible && curves[segment]) {
        curves[segment].getPointAt(along, scratch);
        pulse.current.position.set(scratch.x, scratch.y, scratch.z + 0.02);
        pulse.current.scale.setScalar(1 + Math.sin(now * 9) * 0.07);
      }
    }
  });

  const span = vertical ? CARD.w + 1.4 : (steps.length - 1) * GAP + CARD.w + 1.2;
  const tall = vertical ? (steps.length - 1) * GAP_V + CARD.h + 1 : 3.6;
  const bg = dark ? SCENE.dark.bg : SCENE.light.bg;

  return (
    <>
      <PerspectiveCamera makeDefault fov={26} near={0.1} far={200} position={[0, 3, 20]} />
      <fog attach="fog" args={[bg, 18, 40]} />
      <Studio dark={dark} tier={tier} />
      <Rig span={span} tall={tall} vertical={vertical} reduced={reduced} />

      {vertical ? (
        <mesh position={[0, 0, -1.1]}>
          <planeGeometry args={[12, tall + 5]} />
          <meshBasicMaterial map={dots} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ) : (
        <group position={[0, FLOOR_Y, 0]} rotation-x={-Math.PI / 2}>
          <mesh>
            <planeGeometry args={[span + 16, 22]} />
            <meshBasicMaterial map={dots} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.6, 0.005]}>
            <planeGeometry args={[span * 1.05, 7]} />
            <meshBasicMaterial
              map={pool}
              transparent
              depthWrite={false}
              opacity={colors.poolOpacity}
              blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
              toneMapped={false}
            />
          </mesh>
          {positions.map((p, i) => (
            <mesh
              key={`${flowKey}-s${i}`}
              ref={(node) => {
                shadows.current[i] = node;
              }}
              position={[p.x + 0.15, -p.z - 0.1, 0.01]}
              visible={false}
            >
              <planeGeometry args={[CARD.w * 1.5, 1.6]} />
              <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={0} />
            </mesh>
          ))}
        </group>
      )}

      {wires.map((geometry, i) => (
        <mesh key={`${flowKey}-${vertical}-w${i}`} geometry={geometry}>
          <meshStandardMaterial color={colors.wire} roughness={0.45} metalness={0.2} />
        </mesh>
      ))}
      {litWires.map((geometry, i) => (
        <mesh key={`${flowKey}-${vertical}-l${i}`} geometry={geometry}>
          <meshBasicMaterial
            ref={(node) => {
              lit.current[i] = node;
            }}
            color={colors.lit}
            transparent
            toneMapped={false}
          />
        </mesh>
      ))}

      {positions.map((p, i) => (
        <group
          key={`${flowKey}-${i}`}
          position={[p.x, p.y, p.z]}
          ref={(node) => {
            cards.current[i] = node;
          }}
          visible={false}
        >
          {vertical ? (
            <sprite position={[0.12, -0.3, -0.3]} scale={[CARD.w * 1.35, CARD.h * 1.9, 1]}>
              <spriteMaterial map={shadow} transparent depthWrite={false} opacity={colors.shadowOpacity} />
            </sprite>
          ) : null}
          <RoundedBox args={[CARD.w, CARD.h, CARD.d]} radius={0.13} smoothness={5}>
            <meshPhysicalMaterial
              ref={(node) => {
                bodies.current[i] = node;
              }}
              color={colors.card}
              roughness={colors.roughness}
              metalness={dark ? 0.25 : 0.05}
              clearcoat={1}
              clearcoatRoughness={0.18}
              envMapIntensity={dark ? 1.1 : 0.5}
            />
          </RoundedBox>
          {ready ? (
            <mesh position={[0, 0, CARD.d / 2 + 0.003]}>
              <planeGeometry args={[CARD.w - 0.08, CARD.h - 0.08]} />
              <meshBasicMaterial
                ref={i === approvalIndex ? approvalFace : undefined}
                map={faceSet!.list[i]}
                transparent
                toneMapped={false}
              />
            </mesh>
          ) : null}
        </group>
      ))}

      <group ref={pulse} visible={false}>
        <mesh>
          <sphereGeometry args={[0.085, 20, 20]} />
          <meshBasicMaterial color={colors.pulse} toneMapped={false} />
        </mesh>
        <sprite scale={[0.9, 0.9, 1]}>
          <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={dark ? 1 : 0.7} />
        </sprite>
        <pointLight color={colors.pulse} intensity={dark ? 7 : 3} distance={4.5} decay={2} />
      </group>

      {tier === "high" ? (
        <Sparkles
          count={vertical ? 30 : 60}
          scale={[span + 2, 4.5, 5]}
          position={[0, 0.6, -0.5]}
          size={2.2}
          speed={reduced ? 0 : 0.25}
          opacity={dark ? 0.55 : 0.3}
          color={colors.sparkle}
        />
      ) : null}
    </>
  );
}

/** The hero's 3D workflow, drawn into the page's shared canvas. */
export default function FlowScene({ className, ...props }: Props & { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={className}>
      <View className="absolute inset-0" index={2}>
        <Scene {...props} box={box} />
      </View>
    </div>
  );
}
