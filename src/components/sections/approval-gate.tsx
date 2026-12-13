"use client";

import { PerspectiveCamera, RoundedBox, View } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { pointer, useTier } from "@/components/three/quality";
import { loadIconTexture, SCENE, Studio, useDotTexture, useRadial } from "@/components/three/studio";

/*
 * Outgoing actions queue up at an approval gate. Each one waits there (amber)
 * until someone approves it (green) and it passes through; one in five is never
 * answered, expires and sinks away. Nothing passes without a decision.
 */
const APPS = ["gmail", "slack", "googlecalendar", "notion", "github", "todoist"];
const GATE_X = 0.6;
const STOP_X = GATE_X - 1.05;
const SPEED = 2.4;
const SPACING = 2.7; // seconds between arrivals at the gate
const HOLD = 1.45; // seconds waiting for a decision
const POOL = 7;
const FLOOR_Y = -0.75;
const YAW = -0.72;

const COLORS = {
  idle: new THREE.Color("#4a67e2"),
  wait: new THREE.Color("#f0a92e"),
  done: new THREE.Color("#2fbf78"),
};

type Props = { dark: boolean; reduced: boolean };

const declined = (j: number) => ((j % 5) + 5) % 5 === 3;

function Gate({ dark, reduced }: Props) {
  const tier = useTier();
  const [icons, setIcons] = useState<THREE.Texture[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void Promise.all(APPS.map((slug) => loadIconTexture(`/apps/${slug}.svg`))).then((list) => {
      if (!cancelled) setIcons(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const dots = useDotTexture(dark ? [74, 84, 120, 0.6] : [140, 150, 185, 0.55], 1.6);
  const glow = useRadial("rgba(255,255,255,1)", "rgba(255,255,255,0)");
  const shadow = useRadial(dark ? "rgba(0,0,0,0.75)" : "rgba(16,22,47,0.3)", "rgba(0,0,0,0)");
  const rail = useMemo(() => new THREE.BoxGeometry(18, 0.02, 0.02), []);

  const packets = useRef<(THREE.Group | null)[]>([]);
  const faces = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const bodies = useRef<(THREE.MeshPhysicalMaterial | null)[]>([]);
  const curtain = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);
  const strips = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const light = useRef<THREE.PointLight>(null);
  const rig = useRef<THREE.Group>(null);
  const tint = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    // Reduced motion: one still moment, an action waiting at the gate.
    const t = reduced ? SPACING * 6 + 0.5 : state.clock.elapsedTime;
    state.camera.lookAt(0.2, 0.35, 0);

    if (rig.current) {
      const k = 1 - Math.exp(-dt * 2.5);
      const ry = reduced ? YAW : YAW + pointer.x * 0.08;
      const rx = reduced ? 0.12 : 0.12 - pointer.y * 0.04;
      rig.current.rotation.y += (ry - rig.current.rotation.y) * k;
      rig.current.rotation.x += (rx - rig.current.rotation.x) * k;
    }

    let waiting = false;
    let passed = -1; // seconds since the most recent approval
    const newest = Math.floor(t / SPACING) + 3;
    for (let j = newest - POOL + 1; j <= newest; j++) {
      const slot = ((j % POOL) + POOL) % POOL;
      const group = packets.current[slot];
      if (!group) continue;
      const age = t - j * SPACING; // time since this packet reached the gate
      const no = declined(j);
      let x: number;
      let y = 0;
      let fade = 1;
      let spin = 0;
      if (age < 0) {
        x = STOP_X + age * SPEED;
      } else if (age < HOLD || (no && age < HOLD + 0.35)) {
        x = STOP_X;
        waiting = true;
      } else if (no) {
        // Unanswered: it expires and drops away instead of going through.
        const s = age - HOLD - 0.35;
        x = STOP_X - s * 0.4;
        y = -s * s * 3.2;
        fade = Math.max(0, 1 - s * 1.4);
        spin = s * 1.6;
      } else {
        const s = age - HOLD;
        x = STOP_X + s * s * 1.6 + s * 1.2;
        if (s < 0.7) passed = passed < 0 ? s : Math.min(passed, s);
      }
      // Fade in from the far left and out to the far right.
      const edge = THREE.MathUtils.smoothstep(x, -8.5, -6.5) * (1 - THREE.MathUtils.smoothstep(x, 6, 8));
      const visible = edge * fade > 0.01;
      group.visible = visible;
      if (!visible) continue;
      const bob = reduced ? 0 : Math.sin(t * 2 + j) * 0.03;
      group.position.set(x, y + bob, 0);
      group.rotation.set(spin * 0.6, 0, -spin);
      group.scale.setScalar(0.55 + edge * 0.45);
      const face = faces.current[slot];
      if (face && icons) {
        const icon = icons[((j % APPS.length) + APPS.length) % APPS.length]!;
        if (face.map !== icon) face.map = icon;
        face.opacity = edge * fade;
      }
      const body = bodies.current[slot];
      if (body) {
        body.opacity = edge * fade;
        const atGate = age >= 0 && age < HOLD + (no ? 0.35 : 0);
        body.emissive.copy(atGate ? COLORS.wait : COLORS.done);
        body.emissiveIntensity = atGate ? (dark ? 0.22 : 0.12) : !no && age >= HOLD && age < HOLD + 0.8 ? (dark ? 0.25 : 0.14) * (1 - (age - HOLD) / 0.8) : 0;
      }
    }

    // The gate's light follows the decision: amber while waiting, green on approval.
    const target = waiting ? COLORS.wait : passed >= 0 ? COLORS.done : COLORS.idle;
    tint.lerp(target, 1 - Math.exp(-dt * 10));
    const strength = waiting ? 1 : passed >= 0 ? 1 - passed / 0.7 : 0.35;
    if (curtain.current) {
      curtain.current.color.copy(tint);
      curtain.current.opacity = (dark ? 0.1 : 0.12) + strength * (dark ? 0.14 : 0.1);
    }
    if (halo.current) {
      halo.current.color.copy(tint);
      halo.current.opacity = (dark ? 0.35 : 0.25) + strength * 0.4;
    }
    strips.current.forEach((strip) => strip?.color.copy(tint));
    if (light.current) {
      light.current.color.copy(tint);
      light.current.intensity = (dark ? 5 : 2.5) * (0.4 + strength * 0.6);
    }
  });

  const bg = dark ? SCENE.dark.bg : SCENE.light.bg;
  return (
    <>
      <PerspectiveCamera makeDefault fov={30} position={[0.4, 1.7, 9.6]} />
      <fog attach="fog" args={[bg, 9, 19]} />
      <Studio dark={dark} tier={tier} />
      <group ref={rig} rotation={[0.12, YAW, 0]}>
        <mesh position={[0, FLOOR_Y, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[22, 10]} />
          <meshBasicMaterial map={dots} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh geometry={rail} position={[0, FLOOR_Y + 0.01, 0]}>
          <meshBasicMaterial color={dark ? "#2a3146" : "#c3cadb"} toneMapped={false} />
        </mesh>

        {/* The gate: two lit pillars, a beam, and a curtain of light between them. */}
        <group position={[GATE_X, 0.55, 0]}>
          {[-1, 1].map((side, i) => (
            <group key={side} position={[0, 0, side * 0.85]}>
              <RoundedBox args={[0.32, 2.7, 0.32]} radius={0.12} smoothness={4}>
                <meshPhysicalMaterial color={dark ? "#141826" : "#ffffff"} roughness={0.3} metalness={dark ? 0.4 : 0.1} clearcoat={1} clearcoatRoughness={0.15} />
              </RoundedBox>
              <mesh position={[0, 0, -side * 0.165]}>
                <boxGeometry args={[0.06, 2.3, 0.01]} />
                <meshBasicMaterial
                  ref={(node) => {
                    strips.current[i] = node;
                  }}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
          <RoundedBox args={[0.32, 0.3, 2.02]} radius={0.12} smoothness={4} position={[0, 1.42, 0]}>
            <meshPhysicalMaterial color={dark ? "#141826" : "#ffffff"} roughness={0.3} metalness={dark ? 0.4 : 0.1} clearcoat={1} clearcoatRoughness={0.15} />
          </RoundedBox>
          <mesh rotation-y={Math.PI / 2}>
            <planeGeometry args={[1.38, 2.5]} />
            <meshBasicMaterial
              ref={curtain}
              transparent
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
              toneMapped={false}
            />
          </mesh>
          <sprite position={[0, 0.1, 0]} scale={[3.4, 3.4, 1]}>
            <spriteMaterial ref={halo} map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
          <pointLight ref={light} position={[-0.6, 0, 0]} distance={5} decay={2} />
        </group>

        {icons ? Array.from({ length: POOL }, (_, slot) => (
          <group
            key={slot}
            ref={(node) => {
              packets.current[slot] = node;
            }}
            visible={false}
          >
            <mesh position={[0.1, FLOOR_Y + 0.02 - 0.0, 0]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[1.6, 1.2]} />
              <meshBasicMaterial map={shadow} transparent depthWrite={false} />
            </mesh>
            <group rotation-y={-YAW}>
              <RoundedBox args={[1.05, 1.05, 0.26]} radius={0.2} smoothness={4}>
                <meshPhysicalMaterial
                  ref={(node) => {
                    bodies.current[slot] = node;
                  }}
                  color={dark ? "#e7ebf6" : "#ffffff"}
                  roughness={0.3}
                  clearcoat={1}
                  clearcoatRoughness={0.15}
                  transparent
                />
              </RoundedBox>
              <mesh position={[0, 0, 0.132]}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial
                  ref={(node) => {
                    faces.current[slot] = node;
                  }}
                  map={icons[slot % icons.length]}
                  transparent
                  toneMapped={false}
                />
              </mesh>
            </group>
          </group>
        )) : null}
      </group>
    </>
  );
}

export default function ApprovalGate({ className, ...props }: Props & { className?: string }) {
  return (
    <View className={className} index={5}>
      <Gate {...props} />
    </View>
  );
}
