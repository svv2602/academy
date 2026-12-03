/**
 * The burrow of the forest's potion (./burrow.ts, part C2b of the cauldron): by the owl's tree, its trunk never between
 * its mouth and the owl's glade; the mouth in front of the mound; dark, then lit.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BURROW, DARK, EYES, EYES_BLINK, EYES_EVERY, EYES_OPEN, LIT, PEEK_FAR, PEEK_NEAR, TAKE_R, createBurrow, eyesGeometry, eyesOpen, moundGeometry, mouthGeometry } from './burrow';
import { OWL_TREE, ZONES } from './layout';

describe('the burrow by the owl\'s tree', () => {
  it('3-4 m off the trunk; its mouth to the glade, the trunk not on that way', () => {
    const d = Math.hypot(BURROW.x - OWL_TREE.x, BURROW.z - OWL_TREE.z);
    expect(d).toBeGreaterThan(3); expect(d).toBeLessThan(4);
    const fx = Math.sin(BURROW.face), fz = Math.cos(BURROW.face);
    const toGlade = Math.atan2(ZONES.owl.x - BURROW.x, ZONES.owl.z - BURROW.z);
    expect(Math.abs(toGlade - BURROW.face)).toBeLessThan(1e-9);
    // the trunk lies more than 2 m off the line from the mouth to the glade
    const tx = OWL_TREE.x - BURROW.x, tz = OWL_TREE.z - BURROW.z;
    expect(Math.abs(tx * fz - tz * fx)).toBeGreaterThan(2);
  });

  it('the mouth stands out of the mound, at its front; dark until lit', () => {
    const mound = moundGeometry(), mouth = mouthGeometry();
    mound.computeBoundingBox(); mouth.computeBoundingBox();
    expect(mouth.boundingBox!.max.z).toBeGreaterThan(mound.boundingBox!.max.z * 0.85);
    expect(mouth.boundingBox!.max.y).toBeLessThan(mound.boundingBox!.max.y);
    const b = createBurrow(() => 0);
    expect(b.colour()).toBe(DARK);
    b.light(true);
    expect(b.colour()).toBe(LIT);
    expect(b.group.visible).toBe(false);          // shown only by the world, while the places are on
    expect(b.mouth.distanceTo(new THREE.Vector3(BURROW.x, b.mouth.y, BURROW.z))).toBeCloseTo(1.5);
  });

  // PLAY-48: someone blinks in the dark burrow - the forest at its budget of draw calls, so in the same one mesh
  it('the eyes: in the one mesh of the burrow, dark as the mouth until they look out; lit - part of the light', () => {
    const b = createBurrow(() => 0), meshes: THREE.Mesh[] = [];
    b.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    expect(meshes).toHaveLength(1);
    const col = meshes[0].geometry.getAttribute('color'), n = eyesGeometry().getAttribute('position').count;
    const tail = () => Array.from({ length: n }, (_, i) => new THREE.Color(col.getX(col.count - n + i), col.getY(col.count - n + i), col.getZ(col.count - n + i)).getHexString());
    const before = col.getX(0);
    expect(new Set(tail())).toEqual(new Set([new THREE.Color(DARK).getHexString()]));
    b.eyes(true);
    expect([b.looking(), new Set(tail())]).toEqual([true, new Set([new THREE.Color(EYES).getHexString()])]);
    expect(col.getX(0)).toBe(before);                  // the mound is not written again
    b.eyes(false);
    expect([b.looking(), new Set(tail())]).toEqual([false, new Set([new THREE.Color(DARK).getHexString()])]);
    b.light(true);
    b.eyes(true);                                      // lit: no eyes of their own any more
    expect([b.looking(), new Set(tail())]).toEqual([false, new Set([new THREE.Color(LIT).getHexString()])]);
  });

  it('they look out a while of every few seconds, with a blink in the middle; the cat wonders from a ring past its foot', () => {
    const open = (t: number) => eyesOpen(t);
    expect(open(0.5)).toBe(false);
    const mid = EYES_EVERY - EYES_OPEN / 2;
    expect([open(mid - 0.3), open(mid), open(mid + 0.3)]).toEqual([true, false, true]);
    expect(open(mid + EYES_EVERY * 3 - 0.3)).toBe(true);
    let on = 0;
    for (let t = 0; t < EYES_EVERY; t += 0.01) if (open(t)) on += 0.01;
    expect(on).toBeCloseTo(EYES_OPEN - EYES_BLINK, 1);
    expect(PEEK_NEAR).toBeGreaterThan(TAKE_R + 1);     // never at its foot, where the place's own word is said
    expect(PEEK_FAR).toBeGreaterThan(PEEK_NEAR);
  });
});
