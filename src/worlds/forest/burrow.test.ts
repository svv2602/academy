/**
 * The burrow of the forest's potion (./burrow.ts, part C2b of the cauldron): by the owl's tree, its trunk never between
 * its mouth and the owl's glade; the mouth in front of the mound; dark, then lit.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BURROW, DARK, LIT, createBurrow, moundGeometry, mouthGeometry } from './burrow';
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
});
