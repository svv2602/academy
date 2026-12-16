/** The short visit of a guest (./guest-run.ts): it comes, eats, hops round its friend, is glad and leaves. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGuestVisit, stepTowards } from './guest-run';
import { makeGuest } from './guests';

const ground = () => 0;
const plan = { from: { x: 0, z: 8 }, at: { x: 0, z: 0 }, ground, speed: 2, ring: 1.1, roundS: 2.4, near: 6 };

/** Runs the visit to its end, her at `friend`: the seconds of each phase and the way of the hops. */
function run(friend: { x: number; z: number }) {
  const guest = makeGuest('rabbit'), said: string[] = [], took: Record<string, number> = {}, round: number[] = [];
  const v = createGuestVisit(guest, plan, { arrived: () => said.push('arrived'), eaten: () => said.push('eaten'), glad: () => said.push('glad'), gone: () => said.push('gone') });
  v.start();
  for (let i = 0; i < 1000 && v.phase !== 'gone'; i++) {
    took[v.phase] = (took[v.phase] ?? 0) + 0.05;
    if (v.phase === 'round' && took.round > 1) round.push(Math.hypot(guest.root.position.x - friend.x, guest.root.position.z - friend.z));
    v.update(0.05, friend);
  }
  return { guest, said, took, round, v };
}

describe('a guest\'s visit', () => {
  it('steps towards a place over the ground and says when it is there', () => {
    const p = new THREE.Vector3();
    expect(stepTowards(p, { x: 0, z: 1 }, 2, 0.25, () => 3)).toBeCloseTo(0);
    expect([p.z, p.y]).toEqual([0.5, 3]);
    stepTowards(p, { x: 0, z: 1 }, 2, 9, ground);
    expect(stepTowards(p, { x: 0, z: 1 }, 2, 0.25, ground)).toBeNull();
  });

  it('comes in 4 s, eats, hops round her, is glad and goes back the way it came, then is not seen', () => {
    const { guest, said, took, round, v } = run({ x: 1, z: 1 });
    expect(said).toEqual(['arrived', 'eaten', 'glad', 'gone']);
    expect(took.come).toBeGreaterThan(3.8);
    expect(took.come).toBeLessThan(4.3);
    expect(took.come + took.eat + took.round + (took.back ?? 0) + took.joy + took.leave).toBeLessThan(17);
    expect(Math.max(...round)).toBeLessThan(2);
    expect(v.phase).toBe('gone');
    expect(guest.root.visible).toBe(false);
  });

  it('turns to what it eats, and is glad where it ate, whatever its ring', () => {
    const guest = makeGuest('rabbit'), v = createGuestVisit(guest, { ...plan, look: { x: 5, z: 0 } }), friend = { x: 1, z: 1 };
    v.start();
    for (let i = 0; i < 200 && v.phase !== 'eat'; i++) v.update(0.05, friend);
    v.update(0.05, friend);
    expect(guest.root.rotation.y).toBeCloseTo(Math.PI / 2, 1);
    for (let i = 0; i < 400 && v.phase !== 'joy'; i++) v.update(0.05, friend);
    expect(Math.hypot(guest.root.position.x, guest.root.position.z)).toBeLessThan(0.06);
  });

  it('hops round the meal\'s place when she has walked away', () => {
    const { round } = run({ x: 15, z: 0 });
    expect(Math.min(...round)).toBeGreaterThan(12);
  });

  it('is gone at once when stopped', () => {
    const guest = makeGuest('rabbit'), v = createGuestVisit(guest, plan);
    v.start(); v.update(1, { x: 0, z: 0 }); v.stop();
    expect([v.phase, guest.root.visible]).toEqual(['gone', false]);
  });
});
