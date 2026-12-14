import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

// a skeleton of two bones (the pelvis, the right hand) and one skinned triangle, at a pelvis height of its own
function skeleton(pelvisY: number) {
  const scene = new THREE.Group(), pelvis = new THREE.Bone(), hand = new THREE.Bone();
  pelvis.name = 'pelvis'; pelvis.position.y = pelvisY; hand.name = 'hand_r'; hand.position.set(-0.6, 0.4, 0);
  pelvis.add(hand); scene.add(pelvis);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ metalness: 0.5 }));
  scene.add(mesh); scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([pelvis, hand]));
  return scene;
}
const ANIMS_PELVIS = 1.0;
const shared = vi.hoisted(() => ({ clips: {} as Record<string, string> }));
vi.mock('../../core/assets', () => {
  return {
    gltf: async (path: string) => {
      if (path !== 'hero/anims') return { scene: skeleton(path === 'glade/mom' ? 0.86 : 0.84), animations: [] };
      // every clip one second long, its pelvis 1 m up but in 'sit' (half)
      const animations = Object.entries(shared.clips).map(([k, name]) => new THREE.AnimationClip(name, 1, [
        new THREE.VectorKeyframeTrack('pelvis.position', [0, 1], k === 'sit' ? [0, 0.5, -0.3, 0, 0.5, -0.3] : [0, 1, 0, 0, 1, 0])]));
      return { scene: skeleton(ANIMS_PELVIS), animations };
    },
  };
});
const { CLIP_OF, DAD_HEIGHT, loadParent, loadParents, MOM_HEIGHT, PARENT_CLIPS, SEAT_HEIGHT, SIT_BACK } = await import('./parents');
shared.clips = { ...CLIP_OF };

describe('parents of the glade', () => {
  it('plays clips that are in the shared hero/anims.glb, one for each thing they do', () => {
    const b = readFileSync('public/models/hero/anims.glb'), n = b.readUInt32LE(12);
    const names = new Set((JSON.parse(b.subarray(20, 20 + n).toString()) as { animations: { name: string }[] }).animations.map((a) => a.name));
    for (const c of PARENT_CLIPS) expect(names, c).toContain(CLIP_OF[c]);
  });
  it('gives mom and dad at their heights, each a model of its own with the right hand inside', async () => {
    const { mom, dad } = await loadParents();
    expect([mom.height, dad.height]).toEqual([MOM_HEIGHT, DAD_HEIGHT]);
    expect(mom.object).not.toBe(dad.object);
    for (const p of [mom, dad]) {
      let inside = false; p.object.traverse((o) => { if (o === p.hand) inside = true; });
      expect(inside).toBe(true);
      expect(p.hand.name).toBe('hand_r');
      p.object.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) expect(((o as THREE.SkinnedMesh).material as THREE.MeshStandardMaterial).metalness).toBe(0); });
    }
  });
  it('scales the clips\' pelvis to the legs, and sits the pelvis just over the seat and a little behind its middle', async () => {
    const p = await loadParent('mom', MOM_HEIGHT);
    const pelvis = p.object.getObjectByName('pelvis')!, at = () => { p.object.updateMatrixWorld(true); return pelvis.getWorldPosition(new THREE.Vector3()).y; };
    p.update(0.1);
    expect(at()).toBeCloseTo(0.86, 3);   // the clip's 1 m times 0.86 / 1
    await p.play('sit');
    p.update(1);
    expect(at()).toBeGreaterThan(SEAT_HEIGHT);
    expect(at()).toBeLessThan(SEAT_HEIGHT + 0.2);
    expect(pelvis.getWorldPosition(new THREE.Vector3()).z).toBeCloseTo(-SIT_BACK, 3);
    await p.play('idle');
    p.update(1);
    expect(pelvis.getWorldPosition(new THREE.Vector3()).z).toBeCloseTo(0, 3);
  });
  it('resolves a clip played once at its end and goes back to standing; a loop at once', async () => {
    const p = await loadParent('dad', DAD_HEIGHT);
    let ended = false;
    const once = p.play('wave', { once: true }).then(() => { ended = true; });
    p.update(0.5); await Promise.resolve();
    expect(ended).toBe(false);
    p.update(0.6); await once;
    expect(ended).toBe(true);
    await expect(p.play('walk')).resolves.toBeUndefined();
    // a clip asked over one played once ends the first
    const first = p.play('yes', { once: true });
    await p.play('talk');
    await expect(first).resolves.toBeUndefined();
  });
});
