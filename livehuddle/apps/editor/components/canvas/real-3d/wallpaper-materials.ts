// Real 3D's wallpaper materials (docs/specs/009-elements/office.md "Wall paint and wallpaper"; 3d-engine.md "The
// scene"): one small texture and one material per wallpaper, made the first time a wall wears it and shared by every
// wall after, never one per room. Laid see-through over the painted face, just in front of it in the depth.

import * as THREE from 'three';
import type { RoomWallpaper } from '@livehuddle/document';
import { wallpaperPixels } from '@/lib/real-3d/wallpaper-texture';

type Paper = Exclude<RoomWallpaper, 'none'>;

const made = new Map<Paper, THREE.MeshLambertMaterial>();

/** The one material wallpaper `paper` is drawn with, made on first use. */
export function wallpaperMaterial(paper: Paper): THREE.MeshLambertMaterial {
  let m = made.get(paper);
  if (m) return m;
  const px = wallpaperPixels(paper);
  const texture = new THREE.DataTexture(px.data, px.width, px.height, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  m = new THREE.MeshLambertMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  made.set(paper, m);
  return m;
}
