// Real 3D's renderer (docs/specs/008-canvas/3d-engine.md): made once on the layer's canvas, with its scene, camera,
// look, outline pass, shader warmup and shared materials, and disposed with the layer.

import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { DEPTH_K } from '@/lib/real-3d/projection';
import { SPACE_3D_PERSPECTIVE_PX } from '@/lib/space-3d/space-3d-camera';
import { createOutlinePass, type OutlinePass } from './outline-pass';
import { laterMaterials, ShaderWarmup } from './shader-warmup';
import { createLook, type Look } from './scene-look';
import { deviceHints, OUTLINE } from './real3d-scene-kit';
import { softwareGpu } from '@/lib/real-3d/adaptive-quality';
import { sceneDrawOff } from '@/lib/real-3d/scene-draw-switch';

export type Real3DEngine = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  outline: OutlinePass;
  look: Look;
  /** Holds a frame while the programs it needs compile off the main thread (shader-warmup.ts). */
  warmup: ShaderWarmup;
  /** Stand-ins for the materials the scene makes later, compiled with its first frame (shader-warmup.ts). */
  later: THREE.Group;
  /** Drawing in software WebGL (adaptive-quality.ts softwareGpu): the outline pass is the cheap one. */
  software: boolean;
  /** The end-to-end suite's switch (scene-draw-switch.ts): the scene runs but sends no frame to the GPU. */
  drawOff: boolean;
  mats: {
    solid: THREE.MeshLambertMaterial;
    glass: THREE.MeshLambertMaterial;
    line: THREE.LineBasicMaterial;
    shadow: THREE.MeshBasicMaterial;
    figure: THREE.MeshLambertMaterial;
  };
};

/** The renderer, once: null until the canvas mounts and after it unmounts. */
export function useReal3DEngine(
  canvasRef: RefObject<HTMLCanvasElement | null>,
): RefObject<Real3DEngine | null> {
  const engineRef = useRef<Real3DEngine | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    THREE.ColorManagement.enabled = false;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      // The canvas only ever gets the ink pass's one screen quad (outline-pass.ts), which has no edge to smooth: the
      // scene's own edges are smoothed in the pass's target. A multisampled canvas cost a resolve every frame for nothing.
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const scene = new THREE.Scene();
    const software = softwareGpu(deviceHints(renderer));
    const look = createLook(scene, renderer, { software });
    const camera = new THREE.Camera();
    const mats = {
      solid: look.mats.solid,
      glass: look.mats.glass,
      line: new THREE.LineBasicMaterial({ color: OUTLINE, transparent: true, opacity: 0.3 }),
      shadow: new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
      figure: look.mats.figure,
    };
    const outline = createOutlinePass({
      k: DEPTH_K,
      perspective: SPACE_3D_PERSPECTIVE_PX,
      ink: OUTLINE,
      cheap: software,
    });
    const warmup = new ShaderWarmup(renderer);
    const later = laterMaterials();
    engineRef.current = {
      renderer,
      scene,
      camera,
      mats,
      outline,
      look,
      warmup,
      later: later.group,
      software,
      drawOff: sceneDrawOff(),
    };
    return () => {
      later.dispose();
      outline.dispose();
      look.dispose();
      mats.line.dispose();
      mats.shadow.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [canvasRef]);
  return engineRef;
}
