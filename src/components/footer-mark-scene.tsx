"use client";

import { PerspectiveCamera, View } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { pointer, useTier } from "@/components/three/quality";
import { SCENE, Studio, useRadial } from "@/components/three/studio";

type Props = { dark: boolean; reduced: boolean };

const WORD = "AgentOS";
const FONT_PX = 256; // glyphs are drawn at this size, then mapped to world units
const CAP = 2.4; // world height of one em
const DEPTH = 0.5;
const LAYERS = 30;
const NODES = [0.12, 0.38, 0.64, 0.88]; // the wire's stops, as in the flat footer
const FOV = 24;

type Glyph = { texture: THREE.CanvasTexture; edge: THREE.CanvasTexture; x: number; width: number; height: number; baseline: number };

/** Each letter of the name drawn into its own texture, plus a thin outline used for its lit edge. */
function useGlyphs() {
  const [glyphs, setGlyphs] = useState<{ list: Glyph[]; width: number; descent: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      const probe = document.createElement("span");
      probe.className = "font-display";
      document.body.append(probe);
      const family = getComputedStyle(probe).fontFamily;
      probe.remove();
      const font = `700 ${FONT_PX}px ${family}`;
      const measure = document.createElement("canvas").getContext("2d")!;
      measure.font = font;
      const tracking = -0.06 * FONT_PX; // the flat wordmark's letter spacing
      const pad = 24;
      const ascent = FONT_PX * 0.95;
      const descentPx = FONT_PX * 0.26;
      const unit = CAP / FONT_PX;
      const list: Glyph[] = [];
      for (let i = 0; i < WORD.length; i++) {
        const char = WORD[i]!;
        const x = measure.measureText(WORD.slice(0, i)).width + tracking * i;
        const w = measure.measureText(char).width;
        const make = (outline: boolean) => {
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(w + pad * 2);
          canvas.height = Math.ceil(ascent + descentPx + pad * 2);
          const ctx = canvas.getContext("2d")!;
          ctx.font = font;
          ctx.textBaseline = "alphabetic";
          if (outline) {
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 7;
            ctx.strokeText(char, pad, pad + ascent);
            ctx.globalCompositeOperation = "destination-in";
            ctx.fillText(char, pad, pad + ascent); // keep only the inner half of the stroke
          } else {
            ctx.fillStyle = "#fff";
            ctx.fillText(char, pad, pad + ascent);
          }
          const texture = new THREE.CanvasTexture(canvas);
          texture.anisotropy = 8;
          return texture;
        };
        list.push({
          texture: make(false),
          edge: make(true),
          x: (x - pad) * unit,
          width: (w + pad * 2) * unit,
          height: (ascent + descentPx + pad * 2) * unit,
          baseline: (descentPx + pad) * unit,
        });
      }
      const total = (measure.measureText(WORD).width + tracking * (WORD.length - 1)) * unit;
      setGlyphs({ list, width: total, descent: descentPx * unit * 0.85 });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(
    () => () =>
      glyphs?.list.forEach((g) => {
        g.texture.dispose();
        g.edge.dispose();
      }),
    [glyphs],
  );
  return glyphs;
}

/**
 * A letter given depth by stacking thin cut-outs of it: one geometry of LAYERS
 * planes, each a little further back and a little darker, so the sides read as
 * a solid, shaded extrusion.
 */
function useLayerGeometry(width: number, height: number, front: string, back: string) {
  return useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const a = new THREE.Color(front);
    const b = new THREE.Color(back);
    const c = new THREE.Color();
    for (let l = 0; l < LAYERS; l++) {
      const z = -(l / (LAYERS - 1)) * DEPTH;
      c.copy(a).lerp(b, l / (LAYERS - 1));
      const o = positions.length / 3;
      positions.push(0, 0, z, width, 0, z, width, height, z, 0, height, z);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let v = 0; v < 4; v++) colors.push(c.r, c.g, c.b);
      indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    geometry.setIndex(indices);
    return geometry;
  }, [width, height, front, back]);
}

function Letter({
  glyph,
  dark,
  groupRef,
  edgeRef,
}: {
  glyph: Glyph;
  dark: boolean;
  groupRef: (g: THREE.Group | null) => void;
  edgeRef: (m: THREE.MeshStandardMaterial | null) => void;
}) {
  const sides = useLayerGeometry(glyph.width, glyph.height, dark ? "#171b28" : "#cdd3e0", dark ? "#06070b" : "#98a1b8");
  useEffect(() => () => sides.dispose(), [sides]);
  // The group's origin is the letter's baseline, so it stands up from there.
  return (
    <group ref={groupRef}>
      <group position={[0, -glyph.baseline, DEPTH / 2]}>
        <mesh geometry={sides}>
          <meshStandardMaterial alphaMap={glyph.texture} alphaTest={0.5} vertexColors roughness={0.6} metalness={0.2} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[glyph.width / 2, glyph.height / 2, 0.002]}>
          <planeGeometry args={[glyph.width, glyph.height]} />
          <meshStandardMaterial
            ref={edgeRef}
            alphaMap={glyph.texture}
            alphaTest={0.5}
            color={dark ? "#434b64" : "#ffffff"}
            roughness={0.4}
            metalness={dark ? 0.25 : 0}
            emissive={dark ? SCENE.dark.cobalt : SCENE.light.cobalt}
            emissiveMap={glyph.edge}
            emissiveIntensity={0}
            envMapIntensity={dark ? 1.1 : 0.7}
          />
        </mesh>
      </group>
    </group>
  );
}

function Word({ dark, reduced, box }: Props & { box: RefObject<HTMLDivElement | null> }) {
  const tier = useTier();
  const glyphs = useGlyphs();
  const glow = useRadial("rgba(255,255,255,1)", "rgba(255,255,255,0)");
  const letters = useRef<(THREE.Group | null)[]>([]);
  const edges = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const mirrors = useRef<(THREE.Group | null)[]>([]);
  const wire = useRef<THREE.Group>(null);
  const spark = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const entrance = useRef(reduced ? 1 : 0);
  const cobalt = dark ? SCENE.dark.cobalt : SCENE.light.cobalt;

  const width = glyphs?.width ?? 10;
  const wireY = CAP * 0.36;
  const left = -width / 2;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = state.clock.elapsedTime;
    const cam = state.camera as THREE.PerspectiveCamera;

    // Frame the word to the box's width, seen from a little above.
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const fit = Math.max((width / 2 + 0.35) / (tan * Math.max(cam.aspect, 0.1)), (CAP * 0.62) / tan);
    const px = reduced ? 0 : pointer.x * 0.6;
    const py = reduced ? 0 : pointer.y * 0.25;
    cam.position.set(px, CAP * 0.55 + 0.9 + py, fit);
    cam.lookAt(0, CAP * 0.36, 0);

    // The letters stand up, left to right, as the footer comes into view.
    const rect = box.current?.getBoundingClientRect();
    const target = reduced || !rect ? 1 : THREE.MathUtils.clamp((window.innerHeight - rect.top) / (rect.height * 0.85), 0, 1);
    entrance.current += (target - entrance.current) * (1 - Math.exp(-dt * 3));
    const e = entrance.current;
    letters.current.forEach((letter, i) => {
      if (!letter || !glyphs) return;
      const g = glyphs.list[i]!;
      const local = THREE.MathUtils.clamp(e * 1.6 - i * 0.09, 0, 1);
      const up = 1 - Math.pow(1 - local, 3);
      letter.position.set(left + g.x, 0, 0);
      letter.rotation.x = -(1 - up) * 1.35;
      const mirror = mirrors.current[i];
      if (mirror) {
        mirror.position.copy(letter.position);
        mirror.rotation.x = letter.rotation.x;
      }
    });

    // The wire draws across once the word is up; a pulse runs along it and lights each letter's edge.
    const drawn = THREE.MathUtils.clamp((e - 0.75) / 0.25, 0, 1);
    if (wire.current) wire.current.scale.x = Math.max(0.001, drawn);
    const run = reduced ? -1 : ((now * 0.16) % 1.25) - 0.1; // a pass every ~8s, with a pause
    const sx = left - 0.6 + run * (width + 1.2);
    if (spark.current) {
      spark.current.visible = drawn > 0.99 && run > -0.05 && run < 1.05;
      spark.current.position.set(sx, wireY, DEPTH / 2 + 0.12);
    }
    if (light.current) {
      light.current.position.set(sx, wireY + 0.4, DEPTH / 2 + 0.9);
      light.current.intensity = spark.current?.visible ? 9 : 0;
    }
    edges.current.forEach((edge, i) => {
      if (!edge || !glyphs) return;
      const g = glyphs.list[i]!;
      const centre = left + g.x + g.width / 2;
      const near = spark.current?.visible ? Math.max(0, 1 - Math.abs(sx - centre) / 1.6) : 0;
      const rest = dark ? 0.03 : 0.02;
      const wanted = rest + near * (dark ? 1.4 : 0.9);
      edge.emissiveIntensity += (wanted * drawn - edge.emissiveIntensity) * (1 - Math.exp(-dt * 6));
    });
  });

  const bg = dark ? SCENE.dark.bg : SCENE.light.bg;
  return (
    <>
      <PerspectiveCamera makeDefault fov={FOV} position={[0, 2, 30]} />
      <Studio dark={dark} tier={tier} />
      <pointLight ref={light} color={cobalt} intensity={0} distance={4.5} decay={1.4} />
      {glyphs ? (
        <>
          {glyphs.list.map((glyph, i) => (
            <Letter
              key={`${i}-${dark}`}
              glyph={glyph}
              dark={dark}
              groupRef={(g) => {
                letters.current[i] = g;
              }}
              edgeRef={(m) => {
                edges.current[i] = m;
              }}
            />
          ))}
          {/* A dim reflection in the floor, on capable devices. */}
          {tier === "high" ? (
            <group position={[0, -glyphs.descent * 2, 0]} scale={[1, -1, 1]}>
              {glyphs.list.map((glyph, i) => (
                <Letter
                  key={`m-${i}-${dark}`}
                  glyph={glyph}
                  dark={dark}
                  groupRef={(g) => {
                    mirrors.current[i] = g;
                  }}
                  edgeRef={() => {}}
                />
              ))}
            </group>
          ) : null}
          <mesh rotation-x={-Math.PI / 2} position={[0, -glyphs.descent, 2]}>
            <planeGeometry args={[width * 3, 12]} />
            <meshBasicMaterial color={bg} transparent opacity={dark ? 0.86 : 0.8} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, -glyphs.descent + 0.005, 0.6]}>
            <planeGeometry args={[width * 1.3, 3.2]} />
            <meshBasicMaterial map={glow} color={cobalt} transparent opacity={dark ? 0.22 : 0.12} depthWrite={false} toneMapped={false} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} />
          </mesh>
          {/* The wire through the name, with its four stops. */}
          <group ref={wire} position={[left - 0.6, wireY, DEPTH / 2 + 0.12]} scale={[0.001, 1, 1]}>
            <mesh position={[(width + 1.2) / 2, 0, 0]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.018, 0.018, width + 1.2, 8]} />
              <meshBasicMaterial color={dark ? "#4a67e2" : "#3454bf"} toneMapped={false} />
            </mesh>
            {NODES.map((n) => (
              <group key={n} position={[0.6 + n * width, 0, 0]}>
                <mesh>
                  <torusGeometry args={[0.1, 0.03, 10, 28]} />
                  <meshBasicMaterial color={dark ? "#5b77ee" : "#3454bf"} toneMapped={false} />
                </mesh>
                <mesh>
                  <circleGeometry args={[0.085, 24]} />
                  <meshBasicMaterial color={dark ? "#0c0e15" : "#ffffff"} toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>
          <group ref={spark} visible={false}>
            <mesh>
              <sphereGeometry args={[0.06, 12, 12]} />
              <meshBasicMaterial color={dark ? "#c3d0ff" : "#3454bf"} toneMapped={false} />
            </mesh>
            <sprite scale={[1, 1, 1]}>
              <spriteMaterial map={glow} color={cobalt} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </group>
        </>
      ) : null}
    </>
  );
}

/** The footer's large name, standing in 3D with the wire running through it. */
export default function FooterMarkScene({ className, ...props }: Props & { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={className}>
      <View className="absolute inset-0" index={7}>
        <Word {...props} box={box} />
      </View>
    </div>
  );
}
