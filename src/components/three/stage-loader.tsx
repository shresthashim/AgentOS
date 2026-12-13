"use client";

import dynamic from "next/dynamic";
import { useWebGL } from "@/lib/webgl";

const Stage = dynamic(() => import("./stage"), { ssr: false });

/** Loads the shared 3D canvas in the browser, and only where WebGL works. */
export function StageLoader() {
  return useWebGL() ? <Stage /> : null;
}
