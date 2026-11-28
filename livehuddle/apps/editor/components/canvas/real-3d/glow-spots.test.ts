// docs/specs/008-canvas/sky-and-weather.md "After dark the lights come on": the drawn light's layers and flicker.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { anyFlicker, FLICKER_TIME, glowLayer, glowMaterial } from './glow-spots';

describe('the glow spots', () => {
  it('adds its light, and flickers by each spot’s phase from one shared time', () => {
    const m = glowMaterial(new THREE.Texture(), 0xffc979);
    expect(m.blending).toBe(THREE.AdditiveBlending);
    expect(m.depthWrite).toBe(false);
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: THREE.ShaderLib.basic.vertexShader,
      fragmentShader: THREE.ShaderLib.basic.fragmentShader,
    };
    m.onBeforeCompile(shader as never, {} as never);
    expect(shader.uniforms.uFlickerTime).toBe(FLICKER_TIME);
    expect(shader.vertexShader).toContain('attribute float aFlicker;');
    expect(shader.fragmentShader).toContain('diffuseColor.a *= vFlicker;');
    m.dispose();
  });

  it('lays one instanced quad per layer, each spot scaled and placed, its phase on it', () => {
    const quad = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.MeshBasicMaterial();
    expect(glowLayer(quad, mat, [])).toBeNull();
    const spots = [
      { x: 10, y: 20, z: 1, r: 30, flicker: 0 },
      { x: 50, y: 60, z: 2, r: 40, flicker: 0.4 },
    ];
    const mesh = glowLayer(quad, mat, spots)!;
    expect(mesh.count).toBe(2);
    const at = new THREE.Matrix4();
    mesh.getMatrixAt(1, at);
    const p = new THREE.Vector3().setFromMatrixPosition(at);
    expect([p.x, p.y, p.z]).toEqual([50, 60, 2]);
    expect(
      Array.from((mesh.geometry.getAttribute('aFlicker') as THREE.BufferAttribute).array),
    ).toEqual([0, expect.closeTo(0.4, 5)]);
    expect(mesh.geometry).not.toBe(quad);
    expect(anyFlicker(spots)).toBe(true);
    expect(anyFlicker([spots[0]!])).toBe(false);
  });
});
