"use client";

import { PerspectiveCamera, View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { pointer, useTier } from "@/components/three/quality";
import { AppTile, BrandTile, SCENE, Studio, useAppIcons, useRadial } from "@/components/three/studio";

type Props = { slugs: readonly string[]; dark: boolean; reduced: boolean };

const FOV = 30;
const DISTANCE = 18;
const SPEED = 0.09; // radians a second: a full orbit in a little over a minute
const SPARKS = 3;

/**
 * Every connected app on one orbit around the closing headline. The ring is
 * tilted toward the viewer, so tiles grow as they swing to the front and
 * below the headline, and shrink and rise as they pass behind it, where the
 * page's frosted glass softens them. The AgentOS tile glows through the glass
 * at the centre, and sparks of data run around the ring.
 */
function Orbit({ slugs, dark, reduced, box }: Props & { box: RefObject<HTMLDivElement | null> }) {
  const tier = useTier();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const [aspect, setAspect] = useState(() => {
    const rect = box.current?.getBoundingClientRect();
    return rect ? Math.round((rect.width / Math.max(rect.height, 1)) * 20) / 20 : 1.8;
  });
  // The ring fills the panel: wide on desktop, tall and narrow on phones.
  const ring = useMemo(() => {
    const height = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const width = height * aspect;
    const narrow = aspect < 1;
    return {
      rx: width * (narrow ? 0.42 : 0.4),
      ry: height * (narrow ? 0.42 : 0.34),
      rz: narrow ? 2 : 3.2,
      tile: narrow ? 0.85 : 1.25,
      core: narrow ? 2.1 : 3.2,
    };
  }, [aspect]);
  const at = (theta: number, out: THREE.Vector3) =>
    out.set(Math.cos(theta) * ring.rx, -Math.sin(theta) * ring.ry, Math.sin(theta) * ring.rz);

  const path = useMemo(() => {
    const points = Array.from({ length: 128 }, (_, i) => {
      const theta = (i / 128) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(theta) * ring.rx, -Math.sin(theta) * ring.ry, Math.sin(theta) * ring.rz);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 256, 0.014, 6, true);
  }, [ring]);
  useEffect(() => () => path.dispose(), [path]);

  const icons = useAppIcons(slugs, dark);
  const glow = useRadial(`rgba(${dark ? SCENE.dark.glow : SCENE.light.glow},1)`, "rgba(0,0,0,0)");
  const shadow = useRadial(dark ? "rgba(0,0,0,0.75)" : "rgba(16,22,47,0.3)", "rgba(0,0,0,0)");
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Group>(null);
  const tiles = useRef<(THREE.Group | null)[]>([]);
  const sparks = useRef<(THREE.Group | null)[]>([]);
  const entrance = useRef(reduced ? 1 : 0);
  const scratch = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = reduced ? 0 : state.clock.elapsedTime;
    const next = Math.round(camera.aspect * 20) / 20;
    if (Number.isFinite(next) && next > 0 && Math.abs(next - aspect) > 0.04) setAspect(next);

    // The ring opens out as the panel scrolls into view.
    const rect = box.current?.getBoundingClientRect();
    const target = reduced || !rect ? 1 : THREE.MathUtils.clamp((window.innerHeight - rect.top) / (window.innerHeight * 0.7), 0, 1);
    entrance.current += (target - entrance.current) * (1 - Math.exp(-dt * 2.5));
    const open = 1 - Math.pow(1 - entrance.current, 3);

    if (group.current) {
      const k = 1 - Math.exp(-dt * 2.5);
      const ry = reduced ? 0 : pointer.x * 0.1;
      const rx = reduced ? 0 : -pointer.y * 0.06;
      group.current.rotation.y += (ry - group.current.rotation.y) * k;
      group.current.rotation.x += (rx - group.current.rotation.x) * k;
      group.current.scale.setScalar(0.6 + open * 0.4);
    }
    if (core.current) {
      core.current.rotation.y = reduced ? -0.3 : Math.sin(now * 0.35) * 0.5 + pointer.x * 0.2;
      core.current.rotation.x = reduced ? 0.15 : Math.cos(now * 0.28) * 0.18 - pointer.y * 0.15;
    }

    tiles.current.forEach((tile, i) => {
      if (!tile) return;
      const theta = (i / slugs.length) * Math.PI * 2 + now * SPEED + (1 - open) * 1.2;
      at(theta, scratch);
      tile.position.copy(scratch);
      tile.position.y += reduced ? 0 : Math.sin(now * 0.9 + i * 1.7) * 0.08;
      tile.rotation.set(Math.sin(now * 0.5 + i) * 0.1, Math.cos(now * 0.4 + i * 2) * 0.16 - Math.cos(theta) * 0.25, 0);
      tile.scale.setScalar(open);
    });
    sparks.current.forEach((spark, i) => {
      if (!spark) return;
      spark.visible = !reduced && open > 0.9;
      const theta = (i / SPARKS) * Math.PI * 2 + now * SPEED * 4.5;
      at(theta, spark.position);
    });
  });

  const bg = dark ? SCENE.dark.bg : SCENE.light.bg;
  return (
    <>
      <PerspectiveCamera makeDefault fov={FOV} position={[0, 0, DISTANCE]} />
      <fog attach="fog" args={[bg, DISTANCE - 1, DISTANCE + 9]} />
      <Studio dark={dark} tier={tier} />
      <group ref={group}>
        <sprite position={[0, 0, -3]} scale={[11, 11, 1]}>
          <spriteMaterial map={glow} transparent depthWrite={false} opacity={dark ? 0.55 : 0.3} blending={THREE.AdditiveBlending} />
        </sprite>
        <group ref={core} position={[0, 0.2, -5.5]}>
          <BrandTile size={ring.core} dark={dark} />
        </group>
        <mesh geometry={path}>
          <meshBasicMaterial color={dark ? "#2a3146" : "#c6ccdc"} toneMapped={false} />
        </mesh>
        {icons
          ? slugs.map((slug, i) => (
              <group
                key={slug}
                ref={(node) => {
                  tiles.current[i] = node;
                }}
              >
                <AppTile icon={icons[i]!} dark={dark} size={ring.tile} shadow={shadow} />
              </group>
            ))
          : null}
        {Array.from({ length: SPARKS }, (_, i) => (
          <group
            key={i}
            ref={(node) => {
              sparks.current[i] = node;
            }}
            visible={false}
          >
            <mesh>
              <sphereGeometry args={[0.06, 12, 12]} />
              <meshBasicMaterial color={dark ? "#c3d0ff" : "#3454bf"} toneMapped={false} />
            </mesh>
            <sprite scale={[0.8, 0.8, 1]}>
              <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </group>
        ))}
      </group>
    </>
  );
}

/** Every connected app, orbiting AgentOS behind the closing headline. */
export default function CtaScene({ className, ...props }: Props & { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={className}>
      <View className="absolute inset-0" index={4}>
        <Orbit {...props} box={box} />
      </View>
    </div>
  );
}
