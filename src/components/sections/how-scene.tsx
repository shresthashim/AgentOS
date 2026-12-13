"use client";

import { PerspectiveCamera, View } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { iconUrl } from "@/components/step-icon";
import { pointer, useTier } from "@/components/three/quality";
import { AppTile, SCENE, Studio, useDotTexture, useIconTextures, useRadial } from "@/components/three/studio";

type Props = { active: number; approved: boolean; dark: boolean; reduced: boolean };

// lucide "mouse-pointer-click", for the "When you press Run" trigger.
const POINTER_SVG =
  '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>';
const glyph = (inner: string, color: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`,
  )}`;

/*
 * One builder, seen from three places. The four trigger options stand on a
 * turntable; the schedule turns to the front and stays. Then the other options
 * sink away and the steps rise along a wire, one after another. Last, a run
 * travels the wire and the email waits at the end, amber, until it is approved.
 */
const Y = 0.62; // tile centre above the floor
const CHAIN = [
  new THREE.Vector3(-3, Y, 0.5),
  new THREE.Vector3(-1, Y, -0.45),
  new THREE.Vector3(1, Y, 0.45),
  new THREE.Vector3(3, Y, -0.5),
];
const TURN = { centre: new THREE.Vector3(-3, Y, -0.85), radius: 1.35 };
// Camera place and aim for each step.
const SHOTS = [
  { at: new THREE.Vector3(-1.7, 2.7, 6.9), look: new THREE.Vector3(-2.75, 0.45, -0.7) },
  { at: new THREE.Vector3(0.2, 4.4, 10.6), look: new THREE.Vector3(0, 0.25, 0) },
  { at: new THREE.Vector3(2.1, 3, 7.6), look: new THREE.Vector3(1.45, 0.45, -0.15) },
];
const AMBER = { dark: "#f3c56b", light: "#c27a0e" };
const GREEN = { dark: "#62d79f", light: "#157a4c" };

const ease = (t: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3);

function Builder({ active, approved, dark, reduced, box }: Props & { box: RefObject<HTMLDivElement | null> }) {
  const tier = useTier();
  const ink = dark ? "#9fb2ff" : "#3454bf";
  const sources = useMemo(
    () => [
      // Turntable: schedule, sheet change, app data, press Run.
      { src: iconUrl("clock", ink) },
      { src: "/apps/googlesheets.svg" },
      { src: iconUrl("inbox", ink) },
      { src: glyph(POINTER_SVG, ink) },
      // The chain after the trigger: read the sheet, write with AI, send the email.
      { src: iconUrl("ai", ink) },
      { src: "/apps/gmail.svg" },
    ],
    [ink],
  );
  const icons = useIconTextures(sources);

  const wire = useMemo(() => {
    const points: THREE.Vector3[] = [];
    CHAIN.forEach((p, i) => {
      points.push(new THREE.Vector3(p.x, 0.03, p.z));
      const next = CHAIN[i + 1];
      if (next) points.push(new THREE.Vector3((p.x + next.x) / 2, 0.03, (p.z + next.z) / 2 + (i % 2 ? 0.5 : -0.5)));
    });
    const curve = new THREE.CatmullRomCurve3(points);
    return { curve, base: new THREE.TubeGeometry(curve, 160, 0.022, 8), lit: new THREE.TubeGeometry(curve, 160, 0.03, 8) };
  }, []);
  useEffect(
    () => () => {
      wire.base.dispose();
      wire.lit.dispose();
    },
    [wire],
  );

  const dots = useDotTexture(dark ? [42, 49, 70, 1] : [176, 184, 204, 1], 1.1);
  const glow = useRadial("rgba(255,255,255,1)", "rgba(255,255,255,0)");
  const shadow = useRadial(dark ? "rgba(0,0,0,0.8)" : "rgba(16,22,47,0.28)", "rgba(0,0,0,0)");

  const rig = useRef<THREE.Group>(null);
  const options = useRef<(THREE.Group | null)[]>([]);
  const steps = useRef<(THREE.Group | null)[]>([]);
  const bodies = useRef<(THREE.MeshPhysicalMaterial | null)[]>([]);
  const lit = useRef<THREE.Mesh>(null);
  const spark = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Sprite>(null);
  const haloMat = useRef<THREE.SpriteMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const since = useRef({ step: -1, time: 0 });
  // Scratch objects the frame loop reuses.
  const temp = useRef({ look: SHOTS[0]!.look.clone(), colour: new THREE.Color(), at: new THREE.Vector3() });
  const litColour = useMemo(() => new THREE.Color(dark ? SCENE.dark.cobalt : SCENE.light.cobalt), [dark]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = state.clock.elapsedTime;
    const { look, colour, at: scratch } = temp.current;
    if (since.current.step !== active) since.current = { step: active, time: now };
    // Under reduced motion every state is shown as finished.
    const t = reduced ? 10 : now - since.current.time;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.6);

    // Camera: glide to this step's shot, with a little pointer parallax and a
    // slow drift as the section scrolls by.
    const shot = SHOTS[active]!;
    const rect = box.current?.getBoundingClientRect();
    const drift = rect ? THREE.MathUtils.clamp((rect.top + rect.height / 2) / window.innerHeight - 0.5, -1, 1) : 0;
    const cam = state.camera;
    scratch.copy(shot.at);
    if (!reduced) {
      scratch.x += pointer.x * 0.5 - drift * 0.8;
      scratch.y += pointer.y * 0.3 + drift * 0.6;
    }
    cam.position.lerp(scratch, k);
    look.lerp(shot.look, k);
    cam.lookAt(look);

    // Turntable: spins in, the schedule comes to the front and lifts.
    const spin = active === 0 ? (1 - ease(t / 1.4)) * Math.PI * 1.1 : 0;
    options.current.forEach((option, i) => {
      if (!option) return;
      const theta = Math.PI / 2 + (i * Math.PI) / 2 + spin;
      const chosen = i === 0;
      const away = active > 0 && !chosen ? ease((t - i * 0.08) / 0.7) : 0;
      option.position.set(
        TURN.centre.x + Math.cos(theta) * TURN.radius,
        Y - away * 1.6 + (chosen && active === 0 ? ease((t - 1.1) / 0.5) * 0.22 : 0),
        TURN.centre.z + Math.sin(theta) * TURN.radius,
      );
      if (chosen && active > 0) option.position.lerp(CHAIN[0]!, ease(t / 0.8));
      option.scale.setScalar(Math.max(0.001, (chosen ? 1 : 0.86) * (1 - away)));
      option.rotation.y = reduced ? 0 : Math.sin(now * 0.6 + i) * 0.08;
    });

    // The steps rise one after another along the wire.
    steps.current.forEach((tile, i) => {
      if (!tile) return;
      const rise = active === 0 ? 0 : active === 1 ? ease((t - 0.35 - i * 0.28) / 0.6) : 1;
      tile.position.set(CHAIN[i + 1]!.x, Y - (1 - rise) * 1.4, CHAIN[i + 1]!.z);
      tile.scale.setScalar(Math.max(0.001, rise));
      tile.rotation.y = reduced ? 0 : Math.sin(now * 0.6 + i * 2) * 0.08;
    });

    // The wire lights from the trigger to wherever the work has reached.
    const reach = active === 0 ? 0 : active === 1 ? ease((t - 0.3) / 1.4) : ease(t / 1.3);
    const count = wire.lit.index ? wire.lit.index.count : 0;
    wire.lit.setDrawRange(0, Math.floor(count * (active === 1 ? reach : active === 2 ? reach : 0)));
    if (lit.current) lit.current.visible = active > 0;

    // The run: a spark travels the wire on the last step and lights each tile it passes.
    if (spark.current && light.current) {
      const running = active === 2 && !reduced && reach < 1;
      spark.current.visible = running;
      wire.curve.getPointAt(Math.min(reach, 1), spark.current.position);
      spark.current.position.y += 0.06;
      light.current.position.copy(spark.current.position).setY(0.9);
      light.current.intensity = running ? 6 : 0;
    }
    bodies.current.forEach((body, i) => {
      if (!body) return;
      const at = i / 3;
      const passed = active === 2 ? THREE.MathUtils.clamp(1 - Math.abs(reach - at) * 4, 0, 1) : 0;
      body.emissive.copy(litColour);
      body.emissiveIntensity = passed * (dark ? 0.55 : 0.3);
    });

    // A halo behind whichever tile matters: the chosen trigger, then the email
    // waiting for approval (amber) and approved (green).
    if (halo.current && haloMat.current) {
      const end = active === 2;
      const target = end ? CHAIN[3]! : active === 0 ? options.current[0]?.position ?? CHAIN[0]! : CHAIN[0]!;
      halo.current.position.set(target.x, target.y, target.z - 0.4);
      if (end) colour.set((approved ? GREEN : AMBER)[dark ? "dark" : "light"]);
      else colour.copy(litColour);
      haloMat.current.color.lerp(colour, k);
      const wanted = (active === 1 ? 0.25 : 0.85) * (dark ? 1 : 0.55);
      haloMat.current.opacity += (wanted - haloMat.current.opacity) * k;
      const pulse = end && !approved && !reduced ? 1 + Math.sin(now * 3) * 0.06 : 1;
      halo.current.scale.setScalar(2.6 * pulse);
    }

    if (rig.current) rig.current.rotation.y = reduced ? 0 : pointer.x * 0.05;
  });

  const bg = dark ? SCENE.dark.bg : SCENE.light.bg;
  const chainIcons = icons ? [icons[1]!, icons[4]!, icons[5]!] : null;
  return (
    <>
      <PerspectiveCamera makeDefault fov={32} position={SHOTS[0]!.at.toArray()} />
      <fog attach="fog" args={[bg, 9, 20]} />
      <Studio dark={dark} tier={tier} />
      <pointLight ref={light} color={litColour} distance={3.2} decay={1.6} intensity={0} />
      <group ref={rig}>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0, -1]}>
          <planeGeometry args={[18, 13]} />
          <meshBasicMaterial map={dots} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, -0.2]}>
          <planeGeometry args={[11, 6]} />
          <meshBasicMaterial map={glow} color={litColour} transparent opacity={dark ? 0.16 : 0.1} depthWrite={false} toneMapped={false} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} />
        </mesh>
        <mesh geometry={wire.base}>
          <meshBasicMaterial color={dark ? "#252b3d" : "#cdd2e0"} toneMapped={false} />
        </mesh>
        <mesh ref={lit} geometry={wire.lit} visible={false}>
          <meshBasicMaterial color={dark ? "#7d94ff" : "#3454bf"} toneMapped={false} />
        </mesh>
        <sprite ref={halo} scale={[2.6, 2.6, 1]}>
          <spriteMaterial ref={haloMat} map={glow} transparent opacity={0} depthWrite={false} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} />
        </sprite>
        {icons
          ? icons.slice(0, 4).map((icon, i) => (
              <group
                key={`option-${i}`}
                ref={(node) => {
                  options.current[i] = node;
                }}
              >
                <AppTile
                  icon={icon}
                  dark={dark}
                  shadow={shadow}
                  bodyRef={
                    i === 0
                      ? (m) => {
                          bodies.current[0] = m;
                        }
                      : undefined
                  }
                />
              </group>
            ))
          : null}
        {chainIcons
          ? chainIcons.map((icon, i) => (
              <group
                key={`step-${i}`}
                ref={(node) => {
                  steps.current[i] = node;
                }}
                scale={0.001}
              >
                <AppTile
                  icon={icon}
                  dark={dark}
                  shadow={shadow}
                  bodyRef={(m) => {
                    bodies.current[i + 1] = m;
                  }}
                />
              </group>
            ))
          : null}
        <group ref={spark} visible={false}>
          <mesh>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshBasicMaterial color={dark ? "#c3d0ff" : "#3454bf"} toneMapped={false} />
          </mesh>
          <sprite scale={[0.9, 0.9, 1]}>
            <spriteMaterial map={glow} color={litColour} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      </group>
    </>
  );
}

/** The builder, drawn on the shared canvas inside the step window. */
export default function HowScene({ className, ...props }: Props & { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={className}>
      <View className="absolute inset-0" index={6}>
        <Builder {...props} box={box} />
      </View>
    </div>
  );
}
