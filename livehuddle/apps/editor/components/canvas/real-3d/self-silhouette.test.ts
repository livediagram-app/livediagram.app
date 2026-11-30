import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { showThrough, silhouetteMaterial } from './self-silhouette';

// docs/specs/008-canvas/3d-view.md "You are never lost behind a piece".
const rig = () => {
  const root = new THREE.Group();
  const joint = new THREE.Group();
  root.add(joint);
  const body = new THREE.Mesh<THREE.BufferGeometry>(
    new THREE.BoxGeometry(),
    new THREE.MeshLambertMaterial(),
  );
  joint.add(body);
  return { root, body };
};
const twins = (o: THREE.Object3D) => o.children.filter((c) => c.userData.selfSilhouette === true);

describe('showThrough', () => {
  it('gives each mesh one twin drawn behind what hides it, just before the mesh itself', () => {
    const { root, body } = rig();
    showThrough(root, true);
    showThrough(root, true);
    const [twin] = twins(body) as THREE.Mesh[];
    expect(twins(body)).toHaveLength(1);
    expect(twin!.geometry).toBe(body.geometry);
    expect(twin!.material).toBe(silhouetteMaterial());
    expect(silhouetteMaterial().depthFunc).toBe(THREE.GreaterDepth);
    expect(silhouetteMaterial().depthWrite).toBe(false);
    expect(twin!.renderOrder).toBeLessThan(body.renderOrder);
    expect(twin!.castShadow).toBe(false);
  });

  it('follows a new look onto the same mesh', () => {
    const { root, body } = rig();
    showThrough(root, true);
    body.geometry = new THREE.SphereGeometry();
    showThrough(root, true);
    expect((twins(body)[0] as THREE.Mesh).geometry).toBe(body.geometry);
  });

  it('binds a skinned mesh twin to the same skeleton', () => {
    const root = new THREE.Group();
    const bone = new THREE.Bone();
    const skinned = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
    skinned.add(bone);
    skinned.bind(new THREE.Skeleton([bone]));
    root.add(skinned);
    showThrough(root, true);
    const twin = twins(skinned)[0] as THREE.SkinnedMesh;
    expect(twin.isSkinnedMesh).toBe(true);
    expect(twin.skeleton).toBe(skinned.skeleton);
  });

  it('takes the twins off and puts the order back for anyone else (a peer, a sitter)', () => {
    const { root, body } = rig();
    showThrough(root, true);
    showThrough(root, false);
    expect(twins(body)).toHaveLength(0);
    expect(body.renderOrder).toBe(0);
  });
});
