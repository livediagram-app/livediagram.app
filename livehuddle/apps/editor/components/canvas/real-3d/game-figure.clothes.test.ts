// Every Clothes option dresses the game character in its own outfit (docs/specs/008-canvas/3d-engine.md
// "Characters", the owner 2026-11-28: "some of the clothes aren't working"). Each option x gender is walked through
// the real figure builder on a stand-in of the shipped pack (the model files' own parts and materials, read from
// characters/*.glb), and what it draws is compared: every option wears parts and paints materials the pack really
// has, the shirt colour paints its top, and no two options of a gender draw the same figure.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AVATAR_CLOTHING, AVATAR_GENDERS, AVATAR_SKIN_TONES } from '@livehuddle/avatar/config';
import { gameLook, skinFactor, SKIN_MATERIALS, type GamePack } from '@/lib/real-3d/game-look';
import { GameFigure } from './game-figure';

type GltfJson = {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { material: number }[] }[];
  materials: { name: string; pbrMetallicRoughness?: { baseColorFactor?: number[] } }[];
};

/** A pack's model file's JSON chunk: its nodes, meshes and materials. */
function gltf(pack: GamePack): GltfJson {
  const buf = readFileSync(new URL(`./characters/${pack}.glb`, import.meta.url));
  const len = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + len).toString()) as GltfJson;
}

/** Each part of a pack and its materials, as the model file holds them. */
function packParts(json: GltfJson): Map<string, string[]> {
  const parts = new Map<string, string[]>();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    parts.set(
      n.name,
      json.meshes[n.mesh]!.primitives.map((p) => json.materials[p.material]!.name),
    );
  }
  return parts;
}

/** The stand-in skeleton's bones and where they stand (x across, y front to back, z up), as the packs' rigs name them. */
const BONES: [string, [number, number, number]][] = [
  ['Hips', [0, 0, -0.5]],
  ['Chest', [0, 0, 0.1]],
  ['Head', [0, 0, 0.35]],
  ['WristL', [0.7, 0, 0.15]],
  ['UpperLegL', [0.15, 0, -0.55]],
  ['UpperLegR', [-0.15, 0, -0.55]],
  ['LowerLegL', [0.15, 0, -1.0]],
];

/**
 * A stand-in pack shaped as three.js loads the file: a part with one material is a skinned mesh under the part's
 * name, one with several a group of them, one per material, each material in its own colour, all bound to one small
 * skeleton. No clips and no real shapes (a box each).
 */
function standIn(json: GltfJson) {
  const scene = new THREE.Group();
  const bones = BONES.map(([n, at]) => {
    const b = new THREE.Bone();
    b.name = n;
    b.position.set(...at);
    scene.add(b);
    return b;
  });
  scene.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const geometry = new THREE.BoxGeometry(0.4, 0.3, 0.6);
  const n = geometry.getAttribute('position').count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  const w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) w[i * 4] = 1;
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
  for (const [part, mats] of packParts(json)) {
    const name = THREE.PropertyBinding.sanitizeNodeName(part);
    const meshes = mats.map((m) => {
      const f = json.materials.find((x) => x.name === m)!.pbrMetallicRoughness?.baseColorFactor;
      const material = new THREE.MeshLambertMaterial({ name: m });
      if (f) material.color.setRGB(f[0]!, f[1]!, f[2]!);
      const mesh = new THREE.SkinnedMesh(geometry, material);
      mesh.bind(skeleton);
      return mesh;
    });
    if (meshes.length === 1) {
      meshes[0]!.name = name;
      scene.add(meshes[0]!);
    } else {
      const group = new THREE.Group();
      group.name = name;
      meshes.forEach((m, i) => (m.name = `${name}_${i}`));
      group.add(...meshes);
      scene.add(group);
    }
  }
  return { scene, clips: new Map<string, THREE.AnimationClip>(), scale: 1 };
}

type Uniforms = Record<string, { value: unknown }>;

/** A painted material's garment uniforms, or null for a plain one. */
const paintOf = (m: THREE.Material): Uniforms | null =>
  (m.userData.garment as Uniforms | undefined) ?? null;

/** What a figure draws: each mesh left on it, as part/material=colour (and its garment paint), sorted. */
function drawn(fig: GameFigure): string[] {
  const out: string[] = [];
  fig.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const part = m.parent && m.parent.type === 'Group' && m.parent.name ? m.parent.name : m.name;
    const mat = m.material as THREE.MeshLambertMaterial;
    const paint = paintOf(mat);
    out.push(
      `${part}/${m.name.startsWith('garment:') ? m.name : mat.name}=${mat.color.getHexString()}` +
        (paint ? `+${JSON.stringify(Object.values(paint).map((u) => u.value))}` : ''),
    );
  });
  return out.sort();
}

/** The figure's meshes of a part whose material is one of `materials`. */
function meshesOf(fig: GameFigure, part: string, materials: string[]): THREE.Mesh[] {
  const p = THREE.PropertyBinding.sanitizeNodeName(part);
  const out: THREE.Mesh[] = [];
  fig.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const at = m.parent && m.parent.type === 'Group' && m.parent.name ? m.parent.name : m.name;
    if (at === p && materials.includes((m.material as THREE.Material).name)) out.push(m);
  });
  return out;
}

const named = (fig: GameFigure, n: string) =>
  fig.object.getObjectByName(n) as THREE.Mesh | undefined;

const PACKS: GamePack[] = ['men', 'women'];
const JSON_OF = Object.fromEntries(PACKS.map((p) => [p, gltf(p)])) as Record<GamePack, GltfJson>;
const SHIRT = '#22c55e';

describe('every Clothes option in 3D', () => {
  for (const { id: gender } of AVATAR_GENDERS) {
    const pack: GamePack = gender === 'female' ? 'women' : 'men';
    const parts = packParts(JSON_OF[pack]);

    it(`${gender}: wears parts and paints materials the pack holds`, () => {
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const g = gameLook({ gender, clothing, shirt: SHIRT });
        for (const part of g.parts) expect(parts.has(part), `${clothing} ${part}`).toBe(true);
        // The clothes' tints (a head's brow tint is the hair's business: a woman's Short head has no brows).
        for (const t of g.tints.filter((x) => !x.part.startsWith('head:')))
          expect(parts.get(t.part), `${clothing} ${t.part}/${t.material}`).toContain(t.material);
      }
    });

    it(`${gender}: draws every worn part, each tint in its colour`, () => {
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const g = gameLook({ gender, clothing, shirt: SHIRT });
        const lines = drawn(new GameFigure(standIn(JSON_OF[pack]), g));
        for (const part of g.parts) {
          const p = THREE.PropertyBinding.sanitizeNodeName(part);
          expect(
            lines.some((l) => l.startsWith(`${p}/`)),
            `${clothing} draws ${part}`,
          ).toBe(true);
        }
        for (const t of g.tints.filter((x) => !x.part.startsWith('head:'))) {
          const p = THREE.PropertyBinding.sanitizeNodeName(t.part);
          const want = `${p}/${t.material}=${t.colour.slice(1).toLowerCase()}`;
          // Painted, the line goes on with its garment's paint.
          expect(
            lines.some((l) => l === want || l.startsWith(`${want}+`)),
            `${clothing} ${t.part}/${t.material}`,
          ).toBe(true);
        }
      }
    });

    it(`${gender}: paints the shirt colour on the top of every option but the white lab coat`, () => {
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const a = drawn(
          new GameFigure(standIn(JSON_OF[pack]), gameLook({ gender, clothing, shirt: SHIRT })),
        );
        const b = drawn(
          new GameFigure(standIn(JSON_OF[pack]), gameLook({ gender, clothing, shirt: '#e11d48' })),
        );
        if (clothing === 'labcoat') expect(a).toEqual(b);
        else expect(a, clothing).not.toEqual(b);
      }
    });

    it(`${gender}: draws no two options alike`, () => {
      const seen = new Map<string, string>();
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const key = drawn(
          new GameFigure(standIn(JSON_OF[pack]), gameLook({ gender, clothing, shirt: SHIRT })),
        ).join('|');
        expect(seen.get(key), `${clothing} draws as ${seen.get(key)}`).toBeUndefined();
        seen.set(key, clothing);
      }
    });

    it(`${gender}: makes each garment the pack has no body for read as its name`, () => {
      const fig = (clothing: string) =>
        new GameFigure(standIn(JSON_OF[pack]), gameLook({ gender, clothing, shirt: SHIRT }));
      const look = (clothing: string) => gameLook({ gender, clothing, shirt: SHIRT });
      const topPaint = (clothing: string) => {
        const g = look(clothing);
        const tops = meshesOf(fig(clothing), g.parts[1], g.top ?? []);
        expect(tops.length, clothing).toBeGreaterThan(0);
        return paintOf(tops[0]!.material as THREE.Material);
      };
      const v4 = (u: Uniforms | null, k: string) => (u![k]!.value as THREE.Vector4).toArray();
      // Stripes: two colours on the top, the stripe a colour of its own.
      const stripes = topPaint('stripes')!;
      expect(stripes.gPattern!.value).toBe(1);
      expect((stripes.gPat!.value as THREE.Color).getHexString()).not.toBe('22c55e');
      // Flannel a check, Hawaiian a print.
      expect(topPaint('flannel')!.gPattern!.value).toBe(2);
      expect(topPaint('hawaiian')!.gPattern!.value).toBe(3);
      // Long sleeves colour the forearms to the wrists: the body's bare arms painted, the wrist past the shoulder.
      for (const c of ['stripes', 'jumper', 'flannel', 'varsity', 'turtleneck']) {
        const g = look(c);
        const skin = meshesOf(fig(c), g.parts[1], ['Skin']);
        expect(skin.length, c).toBeGreaterThan(0);
        const u = paintOf(skin[0]!.material as THREE.Material);
        expect(v4(u, 'gSleeve')[3], c).toBe(1);
        const [armX, wristX] = (u!.gArm!.value as THREE.Vector2).toArray();
        expect(wristX, c).toBeGreaterThan(armX);
      }
      // Varsity's sleeves are white, not the shirt.
      expect(v4(topPaint('varsity'), 'gSleeve').slice(0, 3)).not.toEqual(
        new THREE.Color(SHIRT).toArray(),
      );
      // A polo's collar and placket, overalls' bib and straps, a hoodie's pocket: panels on the front.
      expect(topPaint('polo')!.gPanels!.value as number).toBeGreaterThan(2);
      expect(v4(topPaint('polo'), 'gCollar')[3]).toBeGreaterThan(0);
      if (pack === 'women')
        expect(topPaint('overalls')!.gPanels!.value as number).toBeGreaterThan(2);
      // A turtleneck paints the neck up to the jaw.
      const tn = look('turtleneck');
      const neck = meshesOf(fig('turtleneck'), tn.parts[0], ['Skin']);
      expect(v4(paintOf(neck[0]!.material as THREE.Material), 'gNeck')[3]).toBe(1);
      // Modelled: a hood on a hoodie, a skirt on a man's Dress and Skirt, tails on a lab coat, an apron's skirt.
      expect(named(fig('hoodie'), 'garment:hood')).toBeTruthy();
      expect(named(fig('labcoat'), 'garment:skirt')).toBeTruthy();
      expect(named(fig('apron'), 'garment:skirt')).toBeTruthy();
      if (pack === 'men') {
        expect(named(fig('dress'), 'garment:skirt')).toBeTruthy();
        expect(named(fig('skirt'), 'garment:skirt')).toBeTruthy();
      }
      // The pack's own T-shirt, Suit and Vest are drawn as shipped.
      for (const c of ['tee', 'suit', 'vest']) expect(look(c).garment, c).toBeUndefined();
    });
  }
});

// Skin (docs/specs/008-canvas/avatar-mode.md "Skin"): a character without a tone, or with Tone 3, is drawn exactly as
// it was before the choice existed; any other tone multiplies the pack's own skin on every part, and nothing else.
describe('skin tones in 3D', () => {
  /** Each mesh's material colour, by part and material, for the figure a look draws. */
  const colours = (fig: GameFigure) => {
    const out = new Map<string, string>();
    fig.object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.name.startsWith('garment:')) return;
      const part = m.parent && m.parent.type === 'Group' && m.parent.name ? m.parent.name : m.name;
      const mat = m.material as THREE.MeshLambertMaterial;
      out.set(`${part}/${mat.name}`, mat.color.getHexString());
    });
    return out;
  };
  const base = (json: GltfJson, material: string) =>
    new THREE.Color().setRGB(
      ...(json.materials
        .find((x) => x.name === material)!
        .pbrMetallicRoughness!.baseColorFactor!.slice(0, 3) as [number, number, number]),
    );

  for (const { id: gender } of AVATAR_GENDERS) {
    const pack: GamePack = gender === 'female' ? 'women' : 'men';
    const json = JSON_OF[pack];

    it(`${gender}: no tone (and Tone 3, and an unknown one) draws every option exactly as before`, () => {
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const before = drawn(
          new GameFigure(standIn(json), gameLook({ gender, clothing, shirt: SHIRT })),
        );
        for (const skin of ['tone-3', 'tone-99']) {
          const g = gameLook({ gender, clothing, shirt: SHIRT, skin });
          expect(g.skin, `${clothing} ${skin}`).toBeUndefined();
          expect(drawn(new GameFigure(standIn(json), g)), `${clothing} ${skin}`).toEqual(before);
        }
        // And the skin itself is the pack's own colour, untinted.
        for (const [at, hex] of colours(
          new GameFigure(standIn(json), gameLook({ gender, clothing, shirt: SHIRT })),
        )) {
          const mat = at.split('/').pop()!;
          if (SKIN_MATERIALS.has(mat))
            expect(hex, `${clothing} ${at}`).toBe(base(json, mat).getHexString());
        }
      }
    });

    it(`${gender}: a tone paints the skin on every worn part, and only the skin`, () => {
      for (const { id: clothing } of AVATAR_CLOTHING) {
        const plain = colours(
          new GameFigure(standIn(json), gameLook({ gender, clothing, shirt: SHIRT })),
        );
        const toned = colours(
          new GameFigure(
            standIn(json),
            gameLook({ gender, clothing, shirt: SHIRT, skin: 'tone-8' }),
          ),
        );
        const f = skinFactor('tone-8')!;
        let skinned = 0;
        for (const [at, hex] of plain) {
          const mat = at.split('/').pop()!;
          if (!SKIN_MATERIALS.has(mat)) {
            expect(toned.get(at), `${clothing} ${at}`).toBe(hex);
            continue;
          }
          const c = base(json, mat);
          const want = new THREE.Color().setRGB(c.r * f[0], c.g * f[1], c.b * f[2]).getHexString();
          expect(toned.get(at), `${clothing} ${at}`).toBe(want);
          skinned++;
        }
        // The head, at least, shows skin in every outfit.
        expect(skinned, clothing).toBeGreaterThan(0);
      }
    });

    it(`${gender}: the ten tones run light to deep`, () => {
      const light = AVATAR_SKIN_TONES.map(({ id }) => {
        const f = skinFactor(id) ?? [1, 1, 1];
        const c = base(json, 'Skin');
        return 0.299 * c.r * f[0] + 0.587 * c.g * f[1] + 0.114 * c.b * f[2];
      });
      for (let i = 1; i < light.length; i++) expect(light[i]!).toBeLessThan(light[i - 1]!);
    });
  }
});
