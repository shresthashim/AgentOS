"use client";

import { PerspectiveCamera, RoundedBox, View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { pointer, useTier } from "@/components/three/quality";
import { loadIconTexture, SCENE, Studio, useRadial } from "@/components/three/studio";

export type CtaTile = { slug: string; x: number; y: number; z: number };
type Props = { tiles: CtaTile[]; dark: boolean; reduced: boolean };

const FOV = 30;
const DISTANCE = 18;
const CORE = new THREE.Vector3(0, 0, -1.5);
const PULSE_PERIOD = 3.2;
const PULSE_TRAVEL = 1.4;

/** Where a tile sits in the scene, from its place on the panel in percent. */
function place(tile: CtaTile, aspect: number) {
  const height = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const width = height * aspect;
  return new THREE.Vector3((tile.x / 100 - 0.5) * width * 0.94, (0.5 - tile.y / 100) * height * 0.9, tile.z);
}

function Constellation({ tiles, dark, reduced, box }: Props & { box: RefObject<HTMLDivElement | null> }) {
  const tier = useTier();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const [aspect, setAspect] = useState(() => {
    const rect = box.current?.getBoundingClientRect();
    return rect ? Math.round((rect.width / Math.max(rect.height, 1)) * 20) / 20 : 1.8;
  });
  const positions = useMemo(() => tiles.map((t) => place(t, aspect)), [tiles, aspect]);
  const curves = useMemo(
    () =>
      positions.map((p) => {
        const bend = new THREE.Vector3(0, p.y, (p.z + CORE.z) / 2);
        return new THREE.CubicBezierCurve3(p.clone(), bend, bend.clone(), CORE.clone());
      }),
    [positions],
  );
  const wires = useMemo(() => curves.map((c) => new THREE.TubeGeometry(c, 48, 0.016, 6, false)), [curves]);
  useEffect(() => () => wires.forEach((g) => g.dispose()), [wires]);

  const [icons, setIcons] = useState<THREE.Texture[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void Promise.all(tiles.map((t) => loadIconTexture(`/apps/${t.slug}.svg`))).then((list) => {
      if (!cancelled) setIcons(list);
    });
    return () => {
      cancelled = true;
    };
  }, [tiles]);

  const glow = useRadial(`rgba(${dark ? SCENE.dark.glow : SCENE.light.glow},1)`, "rgba(0,0,0,0)");
  const group = useRef<THREE.Group>(null);
  const tileRefs = useRef<(THREE.Group | null)[]>([]);
  const pulses = useRef<(THREE.Group | null)[]>([]);
  const core = useRef<THREE.Sprite>(null);
  const entrance = useRef(reduced ? 1 : 0);
  const scratch = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = state.clock.elapsedTime;
    const next = Math.round(camera.aspect * 20) / 20;
    if (Number.isFinite(next) && next > 0 && Math.abs(next - aspect) > 0.04) setAspect(next);

    // Tiles drift in from the dark as the panel scrolls into view.
    const rect = box.current?.getBoundingClientRect();
    const target = reduced || !rect ? 1 : THREE.MathUtils.clamp((window.innerHeight - rect.top) / (window.innerHeight * 0.75), 0, 1);
    entrance.current += (target - entrance.current) * (1 - Math.exp(-dt * 3));
    const shown = entrance.current;

    if (group.current) {
      const k = 1 - Math.exp(-dt * 2.5);
      const ry = reduced ? 0 : pointer.x * 0.12 + Math.sin(now * 0.15) * 0.04;
      const rx = reduced ? 0 : -pointer.y * 0.07;
      group.current.rotation.y += (ry - group.current.rotation.y) * k;
      group.current.rotation.x += (rx - group.current.rotation.x) * k;
    }

    let arriving = 0;
    tileRefs.current.forEach((tile, i) => {
      if (!tile) return;
      const p = positions[i]!;
      const local = THREE.MathUtils.clamp(shown * 1.4 - i * 0.06, 0, 1);
      const eased = 1 - Math.pow(1 - local, 3);
      const bob = reduced ? 0 : Math.sin(now * 0.8 + i * 1.7) * 0.12;
      tile.position.set(p.x, p.y + bob, p.z - (1 - eased) * 7);
      tile.scale.setScalar(0.5 + eased * 0.5);
      tile.rotation.set(
        reduced ? 0 : Math.sin(now * 0.5 + i) * 0.08,
        reduced ? 0 : Math.cos(now * 0.4 + i * 2) * 0.12 - p.x * 0.02,
        0,
      );
    });
    wires.forEach((geometry) => geometry.setDrawRange(0, Math.floor(THREE.MathUtils.clamp(shown * 1.2 - 0.2, 0, 1) * 48) * 36));

    // Data runs from every app into the middle, one after another.
    pulses.current.forEach((pulse, i) => {
      if (!pulse) return;
      const phase = (now + i * 0.45) % PULSE_PERIOD;
      const t = phase / PULSE_TRAVEL;
      const visible = !reduced && shown > 0.9 && t < 1;
      pulse.visible = visible;
      if (!visible) return;
      curves[i]!.getPointAt(t, scratch);
      pulse.position.copy(scratch);
      if (t > 0.85) arriving = Math.max(arriving, (t - 0.85) / 0.15);
    });
    if (core.current) {
      const base = dark ? 0.55 : 0.32;
      const material = core.current.material;
      material.opacity += (base * shown + arriving * 0.35 - material.opacity) * (1 - Math.exp(-dt * 8));
    }
  });

  const bg = dark ? SCENE.dark.bg : SCENE.light.bg;
  return (
    <>
      <PerspectiveCamera makeDefault fov={FOV} position={[0, 0, DISTANCE]} />
      <fog attach="fog" args={[bg, DISTANCE, DISTANCE + 22]} />
      <Studio dark={dark} tier={tier} />
      <group ref={group}>
        <sprite ref={core} position={CORE} scale={[7, 7, 1]}>
          <spriteMaterial map={glow} transparent depthWrite={false} opacity={0} blending={THREE.AdditiveBlending} />
        </sprite>
        {wires.map((geometry, i) => (
          <mesh key={`w${i}-${aspect}`} geometry={geometry}>
            <meshBasicMaterial color={dark ? "#2a3146" : "#c3cadb"} toneMapped={false} />
          </mesh>
        ))}
        {tiles.map((t, i) => (
          <group
            key={t.slug}
            ref={(node) => {
              tileRefs.current[i] = node;
            }}
          >
            <RoundedBox args={[1.2, 1.2, 0.3]} radius={0.2} smoothness={5}>
              <meshPhysicalMaterial
                color={dark ? "#e7ebf6" : "#ffffff"}
                roughness={0.3}
                clearcoat={1}
                clearcoatRoughness={0.15}
                envMapIntensity={0.9}
              />
            </RoundedBox>
            {icons ? (
              <mesh position={[0, 0, 0.152]}>
                <planeGeometry args={[1.1, 1.1]} />
                <meshBasicMaterial map={icons[i]} transparent toneMapped={false} />
              </mesh>
            ) : null}
          </group>
        ))}
        {tiles.map((t, i) => (
          <group
            key={`p-${t.slug}`}
            ref={(node) => {
              pulses.current[i] = node;
            }}
            visible={false}
          >
            <mesh>
              <sphereGeometry args={[0.05, 12, 12]} />
              <meshBasicMaterial color={dark ? "#c3d0ff" : "#3454bf"} toneMapped={false} />
            </mesh>
            <sprite scale={[0.6, 0.6, 1]}>
              <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </group>
        ))}
      </group>
    </>
  );
}

/** Every connected app, wired into AgentOS, behind the closing headline. */
export default function CtaScene({ className, ...props }: Props & { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={className}>
      <View className="absolute inset-0" index={4}>
        <Constellation {...props} box={box} />
      </View>
    </div>
  );
}
