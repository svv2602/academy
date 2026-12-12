import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Butterflies, clearOf, EYE_CLEAR, EYE_FADE, EYE_HALF, EYE_SMALL, eyeFade } from './butterflies';

/** The world as the game builds it: some butterflies over the flowers, the task ones are added after them. */
function meadow(ambient: number, capacity = 96) {
  const flies = new Butterflies(new THREE.Scene(), capacity, () => 0);
  for (let i = 0; i < ambient; i++) flies.add(i, -i, 2, '#ffffff');
  return flies;
}

describe('Butterflies.truncate', () => {
  it('removes the last butterflies from the list and from what is drawn', () => {
    const flies = meadow(22);
    const first = flies.flies.length;
    for (let i = 0; i < 7; i++) flies.add(50 + i, 50, 0.45, '#ff4fa3', 1.5);
    expect(flies.flies.length).toBe(29);
    expect(flies.mesh.count).toBe(29);
    const kept = flies.flies.slice(0, first);

    flies.truncate(7);

    expect(flies.flies.length).toBe(first);
    expect(flies.mesh.count).toBe(first);
    expect(flies.flies).toEqual(kept);          // the ones over the flowers are untouched
    expect(flies.flies.every((f, i) => f === kept[i])).toBe(true);
  });

  it('gives the freed places to the next butterflies', () => {
    const flies = meadow(22);
    const id = flies.add(50, 50, 0.45, '#ff4fa3');
    expect(id).toBe(22);
    flies.truncate(1);
    expect(flies.add(60, 60, 0.45, '#7a5cff')).toBe(22);
    expect(flies.mesh.count).toBe(23);
    const colour = new THREE.Color();
    flies.mesh.getColorAt(22, colour);
    expect(colour.getHexString()).toBe(new THREE.Color('#7a5cff').getHexString());
  });

  it('keeps the world the same after a task was opened and closed ten times', () => {
    const flies = meadow(22);
    for (let round = 0; round < 10; round++) {
      const n = 3 + (round % 7);                // 3..9, as the task asks for
      const first = flies.flies.length;
      for (let i = 0; i < n; i++) expect(flies.add(50 + i, 50, 0.45, '#ff4fa3')).toBe(first + i);
      flies.truncate(n);
      expect(flies.flies.length).toBe(22);
      expect(flies.mesh.count).toBe(22);
    }
    // ten rounds of up to nine butterflies would not fit the 96 places if they were not given back
    expect(flies.mesh.count).toBeLessThanOrEqual(flies.mesh.instanceMatrix.count);
    expect(() => flies.update(1)).not.toThrow();
  });

  it('moves and draws only the butterflies that are left', () => {
    const flies = meadow(4);
    flies.add(50, 50, 0.45, '#ff4fa3');
    flies.update(1);
    const before = flies.mesh.instanceMatrix.array.slice(4 * 16, 5 * 16);
    flies.truncate(1);
    flies.update(2);
    // the removed place is no longer written to
    expect([...flies.mesh.instanceMatrix.array.slice(4 * 16, 5 * 16)]).toEqual([...before]);
    expect(flies.mesh.count).toBe(4);
  });
});

describe('the butterflies keep clear of the view (clearOf; the gate of 2026-12-12: a wing filled the frame of a task)', () => {
  const eye = new THREE.Vector3(0, 4, 8);
  // a task 8 m before the camera, 1.6 by 1 m (the two glades of the first world)
  const task = { center: new THREE.Vector3(0, 0, 0), facing: 0, extent: { side: 1.6, depth: 1 } };
  const out = new THREE.Vector3();
  /** The least distance from a point to the segment eye - task's middle. */
  const offLine = (p: THREE.Vector3) => {
    const d = task.center.clone().sub(eye), s = Math.min(1, Math.max(0, p.clone().sub(eye).dot(d) / d.lengthSq()));
    return p.distanceTo(eye.clone().addScaledVector(d, s));
  };

  it(`no nearer than ${EYE_CLEAR} m to the camera, a task open or not`, () => {
    for (const p of [new THREE.Vector3(0.3, 4.2, 7.5), new THREE.Vector3(0, 4, 8), new THREE.Vector3(-1, 3.5, 7)]) {
      expect(clearOf(p, { eye, task: null }, out).distanceTo(eye)).toBeGreaterThanOrEqual(EYE_CLEAR - 1e-6);
      expect(clearOf(p, { eye, task }, out).distanceTo(eye)).toBeGreaterThanOrEqual(EYE_CLEAR - 1e-6);
    }
  });
  it('far from the camera and with no task open: drawn where it flies', () => {
    const p = new THREE.Vector3(3, 1.5, -2);
    expect(clearOf(p, { eye, task: null }, out).toArray()).toEqual(p.toArray());
  });
  it('a task open: none between the camera and its place, nor over the place; one aside stays where it flies', () => {
    for (let i = 1; i < 10; i++) {
      const p = eye.clone().lerp(task.center, i / 10).add(new THREE.Vector3(0.1 * (i % 3), 0.05, 0));
      expect(offLine(p)).toBeLessThan(0.5);                // on the line of sight
      const q = clearOf(p, { eye, task }, out).clone();
      expect(offLine(q), `at ${i / 10} of the way`).toBeGreaterThan(0.6 + (Math.hypot(1.6, 1) + 0.3 - 0.6) * (i / 10));
    }
    const over = new THREE.Vector3(0.5, 1.2, 0.2);        // over the place itself
    const q = clearOf(over, { eye, task }, out);
    expect(Math.abs(q.x) > 1.6 + 0.3 || Math.abs(q.z) > 1 + 0.3 || offLine(q) > 1).toBe(true);
    const aside = new THREE.Vector3(9, 1.5, -1);
    expect(clearOf(aside, { eye, task }, out).toArray()).toEqual(aside.toArray());
  });
  it('drawn so by update(), its own flight kept; the mesh named for the checks', () => {
    const flies = meadow(0);
    expect(flies.mesh.name).toBe('butterflies');
    const id = flies.add(0, 4, 0, '#ff4fa3');
    flies.flies[id].home.set(0, 2, 4);                      // half way between the camera and the task
    flies.clear = () => ({ eye, task });
    flies.update(0);
    const m = new THREE.Matrix4(), at = new THREE.Vector3();
    flies.mesh.getMatrixAt(id, m); at.setFromMatrixPosition(m);
    expect(offLine(at)).toBeGreaterThan(1);
    expect(offLine(flies.flies[id].pos)).toBeLessThan(0.5);  // where it flies is its own
  });
});

describe('the butterflies shrink near the camera (EYE_FADE; the lead 2026-12-12: up to ~5 m one read as a lilac bow the size of the cat)', () => {
  it(`nothing at ${EYE_CLEAR} m and nearer, its whole size from ${EYE_FADE} m, growing steadily between`, () => {
    expect(eyeFade(0)).toBe(0);
    expect(eyeFade(EYE_CLEAR)).toBe(0);
    expect(eyeFade(EYE_HALF)).toBeCloseTo(EYE_SMALL, 9);
    expect(eyeFade(EYE_FADE)).toBe(1);
    expect(eyeFade(20)).toBe(1);
    expect([EYE_CLEAR, EYE_HALF, EYE_FADE, EYE_SMALL]).toEqual([2, 3, 6, 0.4]);   // the lead's numbers of 2026-12-12
    let last = 0;
    for (let d = EYE_CLEAR; d <= EYE_FADE + 1e-9; d += 0.05) {
      const k = eyeFade(d);
      expect(k).toBeGreaterThanOrEqual(last);
      expect(k - last, `no jump at ${d.toFixed(2)} m`).toBeLessThan(0.06);
      last = k;
    }
  });

  /** The size a butterfly is drawn with by update(), with the camera at `eye`. */
  const drawnSize = (flies: Butterflies, id: number) => {
    const m = new THREE.Matrix4();
    flies.mesh.getMatrixAt(id, m);           // the length of a column: decompose() calls a zero scale 1
    return { at: new THREE.Vector3().setFromMatrixPosition(m), size: new THREE.Vector3().setFromMatrixColumn(m, 0).length() };
  };
  const eye = new THREE.Vector3(0, 2, 0);

  it('update() draws one flying nearer and nearer smaller and smaller, down to nothing; far ones at their size', () => {
    const flies = meadow(0);
    const id = flies.add(0, 0, 0, '#c9a6ff', 1.5);
    flies.flies[id].landed = true;                           // held where it is put: the distance is exact
    flies.clear = () => ({ eye, task: null });
    let last = Infinity;
    for (const d of [8, 6, 5, 4.4, 3.3, 3, 2.6, 2.2, 2, 1.2, 0.3]) {
      flies.flies[id].pos.set(0, 2, d);
      flies.update(0);
      const { size } = drawnSize(flies, id);
      if (d >= EYE_FADE) expect(size).toBeCloseTo(1.5, 6);
      if (d <= EYE_CLEAR) expect(size).toBe(0);
      expect(size).toBeLessThanOrEqual(last);
      last = size;
    }
    expect(flies.flies[id].scale).toBe(1.5);               // its own size is kept, only how it is drawn changes
  });

  it('one a task counts (fade false) keeps its size near the camera, kept off it as before', () => {
    const flies = meadow(0);
    const id = flies.add(0, 0, 0, '#ff4fa3', 1.5);
    flies.flies[id].fade = false;
    flies.clear = () => ({ eye, task: null });
    for (const d of [3, 2.5, 1]) {
      flies.flies[id].home.set(0, 2, d);
      flies.update(0);
      const { at, size } = drawnSize(flies, id);
      expect(size).toBeCloseTo(1.5, 6);
      expect(at.distanceTo(eye)).toBeGreaterThanOrEqual(EYE_CLEAR - 1e-6);
    }
  });

  it('a new butterfly fades; with no camera known (clear null) all are drawn at their size', () => {
    const flies = meadow(0);
    const id = flies.add(0, 0, 0, '#ffffff', 1.2);
    expect(flies.flies[id].fade).toBe(true);
    flies.flies[id].home.set(0, 2, 0.5);
    flies.update(0);
    expect(drawnSize(flies, id).size).toBeCloseTo(1.2, 6);
  });
});
