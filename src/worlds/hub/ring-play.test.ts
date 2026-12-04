/** The pet plays round the ring of mushrooms while she stands by the stump (./ring-play.ts). */
import { describe, expect, it } from 'vitest';
import { DANCE, PLAY, dancePlay, ringPlay } from './ring-play';

const stump = { x: 5, z: 3 };
function setup(at: { x: number; z: number }) {
  const hero = { ...at }, state = { busy: false };
  const steer = ringPlay(stump, () => hero, () => state.busy);
  const pet = { x: at.x + 0.8, z: at.z };
  const run = (sec: number) => { let r = null; for (let t = 0; t < sec; t += 1 / 60) r = steer(1 / 60, pet); return r as { x: number; z: number } | null; };
  return { hero, state, run };
}

describe('the pet at the ring of mushrooms', () => {
  it('by her side until she has stood by the stump a moment; then round the ring, just outside it', () => {
    const s = setup({ x: stump.x + 3, z: stump.z });
    expect(s.run(PLAY.still - 0.3)).toBeNull();
    const a = s.run(0.5)!;
    expect(a).not.toBeNull();
    expect(Math.hypot(a.x - stump.x, a.z - stump.z)).toBeCloseTo(PLAY.r);
    const b = s.run(1)!;
    const turned = Math.atan2(b.x - stump.x, b.z - stump.z) - Math.atan2(a.x - stump.x, a.z - stump.z);
    expect(Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)))).toBeCloseTo(PLAY.turn, 1);
  });

  it('not while she walks, nor far from the stump', () => {
    const far = setup({ x: stump.x + PLAY.near + 1, z: stump.z });
    expect(far.run(5)).toBeNull();
    const walking = setup({ x: stump.x + 3, z: stump.z });
    for (let i = 0; i < 300; i++) { walking.hero.z += 0.03; if (walking.hero.z > stump.z + 2) walking.hero.z = stump.z - 2; expect(walking.run(1 / 60)).toBeNull(); }
  });

  it('back by her side once she walks off past the leave, or a scene takes the controls', () => {
    const s = setup({ x: stump.x + 3, z: stump.z });
    expect(s.run(2)).not.toBeNull();
    s.hero.x = stump.x + PLAY.leave - 0.3;   // a step inside the leave: it plays on
    expect(s.run(0.2)).not.toBeNull();
    s.hero.x = stump.x + PLAY.leave + 0.3;
    expect(s.run(0.1)).toBeNull();
    const t = setup({ x: stump.x + 3, z: stump.z });
    expect(t.run(2)).not.toBeNull();
    t.state.busy = true;
    expect(t.run(0.1)).toBeNull();
  });
});

describe('Zheleyka\'s dance at the ring (PLAY-53)', () => {
  it('once she has stood a moment: the three places of the dance in its order, again and again, the middle one toward her', () => {
    const hero = { x: stump.x + 3, z: stump.z }, state = { busy: false };
    let began = 0;
    const steer = dancePlay(stump, () => hero, () => state.busy, [2, 0, 1], () => { began++; });
    const pet = { x: hero.x + 0.8, z: hero.z };
    // the bear goes straight to where it is led
    const step = () => { const to = steer(1 / 60, pet); if (to) { pet.x = to.x; pet.z = to.z; } return to; };
    for (let t = 0; t < PLAY.still - 0.3; t += 1 / 60) expect(step()).toBeNull();
    const seen: { x: number; z: number }[] = [];
    for (let t = 0; t < 6; t += 1 / 60) { const to = step(); if (!to) continue; if (!seen.length || Math.hypot(to.x - seen.at(-1)!.x, to.z - seen.at(-1)!.z) > 1e-6) seen.push({ ...to }); }
    expect(began).toBe(1);
    const ang = (p: { x: number; z: number }) => Math.atan2(p.x - stump.x, p.z - stump.z), toHer = ang(hero);
    const idx = seen.map((p) => Math.round((Math.atan2(Math.sin(ang(p) - toHer), Math.cos(ang(p) - toHer))) / DANCE.step) + 1);
    expect(idx.slice(0, 6)).toEqual([2, 0, 1, 2, 0, 1]);
    for (const p of seen) expect(Math.hypot(p.x - stump.x, p.z - stump.z)).toBeCloseTo(PLAY.r);
    // a scene takes the controls: by her side; she stands again - it begins again
    state.busy = true; expect(step()).toBeNull();
    state.busy = false;
    for (let t = 0; t < PLAY.still + 0.2; t += 1 / 60) step();
    expect(began).toBe(2);
  });
});
