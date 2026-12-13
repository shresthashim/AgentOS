"use client";

import { PerspectiveCamera, RoundedBox, View } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { pointer, useTier } from "@/components/three/quality";
import { BrandTile, darkLogoFilter, loadIconTexture, SCENE, Studio, useRadial } from "@/components/three/studio";

export type HubTile = { slug: string; x: number; y: number };
type Props = {
  tiles: HubTile[];
  active: number;
  hovered: number | null;
  dark: boolean;
  reduced: boolean;
  /** Called once the app logos are drawn, so the page can hide its flat tiles. */
  onReady?: () => void;
};

const FOV = 30;
const DISTANCE = 16.2;
/** Width of the scene at the tiles' depth: the hub square maps onto it exactly. */
const SPAN = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const TILE = 1.02;
const CORE_EDGE = 1.25;

/** Hub square percent to scene units, so 3D tiles sit under their buttons. */
const toScene = (t: HubTile) => new THREE.Vector3((t.x / 100 - 0.5) * SPAN, (0.5 - t.y / 100) * SPAN, 0);

/**
 * The integrations hub in three dimensions: the glossy AgentOS tile in the
 * middle turns toward the chosen app, the app tiles float around it and the
 * chosen one lifts toward the viewer, with light running out along its wire.
 * The buttons themselves stay in the page, over this scene.
 */
function Hub({ tiles, active, hovered, dark, reduced, onReady }: Props) {
  const tier = useTier();
  const positions = useMemo(() => tiles.map(toScene), [tiles]);
  const wires = useMemo(
    () =>
      positions.map((p) => {
        const dir = p.clone().normalize();
        const from = dir.clone().multiplyScalar(CORE_EDGE);
        const to = p.clone().sub(dir.clone().multiplyScalar(TILE * 0.62));
        return new THREE.LineCurve3(from, to);
      }),
    [positions],
  );
  const tubes = useMemo(() => wires.map((w) => new THREE.TubeGeometry(w, 1, 0.012, 6, false)), [wires]);
  const litTube = useMemo(() => wires.map((w) => new THREE.TubeGeometry(w, 1, 0.026, 8, false)), [wires]);
  useEffect(
    () => () => {
      tubes.forEach((g) => g.dispose());
      litTube.forEach((g) => g.dispose());
    },
    [tubes, litTube],
  );

  const [icons, setIcons] = useState<THREE.Texture[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      tiles.map((t) => loadIconTexture(`/apps/${t.slug}.svg`, dark ? darkLogoFilter(t.slug) : undefined)),
    ).then((list) => {
      if (cancelled) return;
      setIcons(list);
      onReady?.();
    });
    return () => {
      cancelled = true;
    };
  }, [tiles, dark, onReady]);

  const glow = useRadial(`rgba(${dark ? SCENE.dark.glow : SCENE.light.glow},0.9)`, "rgba(0,0,0,0)");
  const shadow = useRadial(dark ? "rgba(0,0,0,0.7)" : "rgba(16,22,47,0.28)", "rgba(0,0,0,0)");
  const ring = useMemo(() => new THREE.TorusGeometry(2.05, 0.012, 8, 160), []);
  // The ring the apps sit on, as in the flat version: 38% of the hub from its centre.
  const track = useMemo(() => new THREE.TorusGeometry(SPAN * 0.38, 0.008, 6, 200), []);

  const core = useRef<THREE.Group>(null);
  const orbit = useRef<THREE.Group>(null);
  const spark = useRef<THREE.Group>(null);
  const tileRefs = useRef<(THREE.Group | null)[]>([]);
  const bodies = useRef<(THREE.MeshPhysicalMaterial | null)[]>([]);
  const halos = useRef<(THREE.SpriteMaterial | null)[]>([]);
  const lit = useRef<(THREE.Mesh | null)[]>([]);
  const lift = useRef<number[]>(tiles.map(() => 0));
  const cobalt = useMemo(() => new THREE.Color(dark ? "#4a67e2" : "#3454bf"), [dark]);
  const scratch = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 4);
    const target = positions[active]!;
    const angle = Math.atan2(target.y, target.x);

    if (core.current) {
      const ty = Math.cos(angle) * 0.42 + (reduced ? 0 : pointer.x * 0.12);
      const tx = -Math.sin(angle) * 0.42 - (reduced ? 0 : pointer.y * 0.1);
      core.current.rotation.y += (ty - core.current.rotation.y) * k;
      core.current.rotation.x += (tx - core.current.rotation.x) * k;
      core.current.position.y = reduced ? 0 : Math.sin(now * 1.1) * 0.06;
    }
    if (orbit.current && !reduced) orbit.current.rotation.z += dt * 0.35;

    tileRefs.current.forEach((tile, i) => {
      if (!tile) return;
      const on = i === active;
      const goal = on ? 1 : hovered === i ? 0.5 : 0;
      lift.current[i]! += (goal - lift.current[i]!) * (1 - Math.exp(-dt * 6));
      const l = lift.current[i]!;
      const p = positions[i]!;
      const bob = reduced ? 0 : Math.sin(now * 0.9 + i * 1.4) * 0.05;
      tile.position.set(p.x, p.y + bob, l * 0.8);
      tile.scale.setScalar(1 + l * 0.12);
      // Each tile turns a little toward the pointer, and toward the core when chosen.
      const ry = (reduced ? 0 : pointer.x * 0.22) - (p.x / SPAN) * 0.5 * l;
      const rx = (reduced ? 0 : -pointer.y * 0.18) + (p.y / SPAN) * 0.5 * l;
      tile.rotation.y += (ry - tile.rotation.y) * k;
      tile.rotation.x += (rx - tile.rotation.x) * k;
      const body = bodies.current[i];
      if (body) {
        body.emissive.copy(cobalt);
        body.emissiveIntensity = l * (dark ? 0.35 : 0.12);
      }
      const halo = halos.current[i];
      if (halo) halo.opacity = l * (dark ? 0.8 : 0.45);
      const wire = lit.current[i];
      if (wire) {
        wire.visible = on;
        (wire.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.65 * l;
      }
    });

    // A spark that runs out from the core along the chosen app's wire.
    if (spark.current) {
      const t = reduced ? 0.6 : (now * 0.75) % 1;
      spark.current.visible = !reduced;
      wires[active]!.getPoint(t, scratch);
      spark.current.position.set(scratch.x, scratch.y, 0.05);
      spark.current.scale.setScalar(Math.sin(t * Math.PI) * 0.9 + 0.15);
    }
  });

  const tileColor = dark ? "#151a28" : "#ffffff";
  return (
    <>
      <PerspectiveCamera makeDefault fov={FOV} position={[0, 0, DISTANCE]} />
      <Studio dark={dark} tier={tier} />

      <sprite position={[0, 0, -1]} scale={[6, 6, 1]}>
        <spriteMaterial map={glow} transparent depthWrite={false} opacity={dark ? 0.5 : 0.28} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite position={[0.25, -0.45, -0.6]} scale={[3.6, 3.6, 1]}>
        <spriteMaterial map={shadow} transparent depthWrite={false} />
      </sprite>

      <mesh geometry={track} position={[0, 0, -0.15]}>
        <meshBasicMaterial color={dark ? "#232a3d" : "#d2d7e4"} toneMapped={false} />
      </mesh>
      {tubes.map((geometry, i) => (
        <mesh key={`w${i}`} geometry={geometry}>
          <meshBasicMaterial color={dark ? "#283046" : "#c6ccdc"} toneMapped={false} />
        </mesh>
      ))}
      {litTube.map((geometry, i) => (
        <mesh
          key={`l${i}`}
          geometry={geometry}
          visible={false}
          ref={(node) => {
            lit.current[i] = node;
          }}
        >
          <meshBasicMaterial color={dark ? "#6f8bff" : "#3454bf"} transparent toneMapped={false} />
        </mesh>
      ))}

      <group rotation-x={1.15}>
        <group ref={orbit}>
          <mesh geometry={ring}>
            <meshBasicMaterial color={dark ? "#3a4566" : "#b6bfd8"} transparent opacity={0.9} toneMapped={false} />
          </mesh>
          <mesh position={[2.05, 0, 0]}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshBasicMaterial color={dark ? "#a9baff" : "#3454bf"} toneMapped={false} />
          </mesh>
        </group>
      </group>
      <group ref={core}>
        <BrandTile size={2} dark={dark} />
      </group>

      {icons
        ? tiles.map((t, i) => (
            <group
              key={t.slug}
              ref={(node) => {
                tileRefs.current[i] = node;
              }}
              position={positions[i]!}
            >
              <sprite position={[0, 0, -0.3]} scale={[2.6, 2.6, 1]}>
                <spriteMaterial
                  ref={(node) => {
                    halos.current[i] = node;
                  }}
                  map={glow}
                  transparent
                  opacity={0}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </sprite>
              <RoundedBox args={[TILE, TILE, 0.26]} radius={0.22} smoothness={5}>
                <meshPhysicalMaterial
                  ref={(node) => {
                    bodies.current[i] = node;
                  }}
                  color={tileColor}
                  roughness={0.3}
                  metalness={dark ? 0.3 : 0.05}
                  clearcoat={1}
                  clearcoatRoughness={0.15}
                  envMapIntensity={dark ? 1.2 : 0.6}
                />
              </RoundedBox>
              <mesh position={[0, 0, 0.132]}>
                <planeGeometry args={[TILE * 0.92, TILE * 0.92]} />
                <meshBasicMaterial map={icons[i]} transparent toneMapped={false} />
              </mesh>
            </group>
          ))
        : null}

      <group ref={spark} visible={false}>
        <mesh>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshBasicMaterial color={dark ? "#c3d0ff" : "#3454bf"} toneMapped={false} />
        </mesh>
        <sprite scale={[0.7, 0.7, 1]}>
          <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>
    </>
  );
}

export default function HubScene({ className, ...props }: Props & { className?: string }) {
  return (
    <View className={className} index={3}>
      <Hub {...props} />
    </View>
  );
}
