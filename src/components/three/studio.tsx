"use client";

import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Tier } from "./quality";

/** Page colours the scenes need; CSS tokens can't reach into WebGL. */
export const SCENE = {
  dark: { bg: "#06070b", cobalt: "#4a67e2", glow: "92,122,255", ink: "#eef0f6" },
  light: { bg: "#f4f5fa", cobalt: "#3454bf", glow: "70,100,220", ink: "#10162f" },
} as const;

/**
 * A photographer's studio, built from light panels rather than an image file: a
 * soft box above, a cobalt strip on the left for the rim, a cooler fill on the
 * right. On weaker devices only the plain lights remain.
 */
export function Studio({ dark, tier }: { dark: boolean; tier: Tier }) {
  return (
    <>
      <ambientLight intensity={dark ? 0.28 : 0.85} />
      <directionalLight position={[-5, 8, 10]} intensity={dark ? 1.25 : 1.7} />
      <directionalLight position={[6, -1, -8]} intensity={dark ? 1.6 : 0.5} color="#6f8bff" />
      {tier === "high" ? (
        <Environment key={dark ? "dark" : "light"} resolution={256} frames={1}>
          <Lightformer form="rect" intensity={dark ? 1.4 : 2.6} position={[0, 7, 5]} rotation-x={Math.PI / 2.6} scale={[16, 3, 1]} />
          <Lightformer form="rect" intensity={dark ? 2.6 : 1.4} color="#5b77ee" position={[-10, 1, 3]} rotation-y={Math.PI / 2} scale={[3, 10, 1]} />
          <Lightformer form="rect" intensity={dark ? 0.9 : 1.6} position={[10, 0, 4]} rotation-y={-Math.PI / 2} scale={[2, 8, 1]} />
          <Lightformer form="circle" intensity={dark ? 0.35 : 0.8} position={[0, -7, 2]} rotation-x={-Math.PI / 2} scale={8} />
        </Environment>
      ) : null}
    </>
  );
}

/** A soft round texture: glows, shadows and pools of light. Drawn once. */
export function useRadial(inner: string, outer: string, size = 128) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const half = size / 2;
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [inner, outer, size]);
}

/** The builder's dot grid, fading out toward its edges. */
export function useDotTexture(rgba: readonly [number, number, number, number], squash = 1.6) {
  return useMemo(() => {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const step = 28;
    for (let y = step / 2; y < size; y += step)
      for (let x = step / 2; x < size; x += step) {
        const dx = (x - size / 2) / (size / 2);
        const dy = (y - size / 2) / (size / 2);
        const fade = Math.max(0, 1 - Math.sqrt(dx * dx * 0.7 + dy * dy * squash));
        ctx.fillStyle = `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${rgba[3] * fade})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [rgba, squash]);
}

/** The filter an app logo needs to read on a dark tile, as in globals.css. */
export function darkLogoFilter(slug: string): string | undefined {
  if (slug === "github" || slug === "notion") return "invert(1)";
  if (slug === "slack") return "brightness(2.6) saturate(1.15)";
  return undefined;
}

/** An image (an app logo) centred on a clear square, as a texture. */
export function loadIconTexture(src: string, filter?: string): Promise<THREE.CanvasTexture> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      if (filter) ctx.filter = filter;
      const inner = size * 0.5;
      ctx.drawImage(image, (size - inner) / 2, (size - inner) / 2, inner, inner);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      resolve(texture);
    };
    image.onerror = reject;
    image.src = src;
  });
}

/*
 * The AgentOS mark in three dimensions: the same route, node, hand-off and ring
 * as components/brand.tsx, raised off a glossy cobalt tile. Coordinates follow
 * the mark's 24-unit grid.
 */
const UNIT = 0.062;
const at = (x: number, y: number, z = 0) => new THREE.Vector3((x - 12) * UNIT, (12 - y) * UNIT, z);

export function BrandTile({ size = 2, dark }: { size?: number; dark: boolean }) {
  const scale = size / 2;
  const parts = useMemo(() => {
    const z = 0.235;
    const route = new THREE.CurvePath<THREE.Vector3>();
    route.add(new THREE.LineCurve3(at(5, 16, z), at(12.5, 16, z)));
    route.add(new THREE.LineCurve3(at(12.5, 16, z), at(17, 8, z)));
    const radius = (1.75 / 2) * UNIT;
    return {
      route: new THREE.TubeGeometry(route, 24, radius, 10, false),
      dashes: [
        [12.5, 14],
        [15.5, 17],
        [18.5, 19],
      ].map(([a, b]) => ({ x: ((a! + b!) / 2 - 12) * UNIT, length: (b! - a!) * UNIT })),
      radius,
      z,
    };
  }, []);
  const mark = (
    <meshStandardMaterial color="#ffffff" emissive="#dfe6ff" emissiveIntensity={0.35} roughness={0.35} />
  );
  return (
    <group scale={scale}>
      <RoundedBox args={[2, 2, 0.4]} radius={0.42} smoothness={6}>
        <meshPhysicalMaterial
          color={dark ? "#3d5bd6" : "#3454bf"}
          roughness={0.28}
          metalness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.12}
          envMapIntensity={1.4}
        />
      </RoundedBox>
      <mesh geometry={parts.route}>{mark}</mesh>
      {parts.dashes.map((dash) => (
        <mesh key={dash.x} position={[dash.x, (12 - 16) * UNIT, parts.z]} rotation-z={Math.PI / 2}>
          <capsuleGeometry args={[parts.radius, Math.max(0.001, dash.length - parts.radius * 2), 4, 8]} />
          {mark}
        </mesh>
      ))}
      <mesh position={at(5, 16, parts.z)} scale={[1, 1, 0.55]}>
        <sphereGeometry args={[2.75 * UNIT, 24, 16]} />
        {mark}
      </mesh>
      <mesh position={at(17.6, 7, parts.z)}>
        <torusGeometry args={[2.6 * UNIT, parts.radius, 12, 40]} />
        {mark}
      </mesh>
    </group>
  );
}
