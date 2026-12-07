import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { JOY_S, RAYS, TURTLES, buildBigOnes, rayGeometry, swimAt, turtleGeometry } from './big';
import { ZONES } from './layout';
import { height } from './terrain';

describe('the big slow ones of the sea', () => {
  it('swim their rounds high over the floor, heading along the circle, the same at the same time', () => {
    for (const r of [...TURTLES, ...RAYS]) {
      for (const t of [0, 3.3, 17, 60]) {
        const { at, heading } = swimAt(r, t);
        const c = ZONES[r.zone];
        expect(Math.hypot(at.x - c.x, at.z - c.z)).toBeCloseTo(r.r, 5);
        expect(at.y - height(at.x, at.z)).toBeGreaterThan(r.up - 0.7);
        // a little later it is where its heading pointed
        const next = swimAt(r, t + 0.05).at, dir = new THREE.Vector2(next.x - at.x, next.z - at.z).normalize();
        expect(dir.x).toBeCloseTo(Math.sin(heading), 1); expect(dir.y).toBeCloseTo(Math.cos(heading), 1);
      }
      expect(swimAt(r, 5).at.toArray()).toEqual(swimAt(r, 5).at.toArray());
    }
  });
  it('two draws, no shadow; flippers and wings are what moves', () => {
    const scene = new THREE.Scene(), b = buildBigOnes(scene);
    expect(b.meshes).toHaveLength(2);
    expect(b.meshes.every((m) => !m.castShadow)).toBe(true);
    expect(b.meshes.map((m) => m.count)).toEqual([TURTLES.length, RAYS.length]);
    for (const g of [turtleGeometry(), rayGeometry()]) {
      const mv = g.getAttribute('move'), moving = Array.from({ length: mv.count }, (_, i) => mv.getX(i)).filter((x) => x > 0).length;
      expect(moving).toBeGreaterThan(0); expect(moving).toBeLessThan(mv.count);
      expect(g.getAttribute('position').count / 3).toBeLessThan(700);
    }
    const m = new THREE.Matrix4();
    b.meshes[0].getMatrixAt(0, m); const before = m.clone();
    b.update(10);
    b.meshes[0].getMatrixAt(0, m);
    expect(m.equals(before)).toBe(false);
  });
  it('a tap on one makes it roll over once, with sparkles and a sound; not while the game is busy', () => {
    const scene = new THREE.Scene(), bursts: unknown[] = [];
    const g = { sparks: { burst: (...a: unknown[]) => bursts.push(a) }, busy: false, started: () => true, touch: true };
    const b = buildBigOnes(scene, g as never);
    b.update(10);
    const first = new THREE.Vector3(...b.state()[0][0].at);
    const at = (p: THREE.Vector3) => p.distanceTo(first) * 1000;
    expect(b.tap(at)).toBe(true);
    b.update(10.5);
    expect(b.state()[0][0].rolling).toBe(true);
    expect(bursts).toHaveLength(1);
    b.update(10 + JOY_S + 0.1);
    expect(b.state()[0][0].rolling).toBe(false);
    g.busy = true;
    expect(b.tap(at)).toBe(false);
    expect(buildBigOnes(new THREE.Scene()).tap(at)).toBe(false);    // no game given: no taps
  });
});

