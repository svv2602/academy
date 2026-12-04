import type { PetSteer } from '../../game/pets';
import { STUMP } from './tree-look';

/**
 * The pet plays at the ring of mushrooms (the customer's word of 2026-11-20, docs/worlds/hub.md «Повторные входы»,
 * п. 3): while she stands by the stump (within PLAY.near of its middle) for PLAY.still seconds, the pet that walks
 * after her runs round the ring, just outside it; as soon as she walks off past PLAY.leave, or a scene takes the
 * controls, it is by her side again. Pure: the stump's place, her place and whether the game is busy come in.
 */
export const PLAY = { near: 4.5, leave: 5.5, still: 1.5, r: STUMP.ring + 0.8, turn: 0.9 } as const;

export function ringPlay(stump: { x: number; z: number }, hero: () => { x: number; z: number }, busy: () => boolean): PetSteer {
  let still = 0, last: { x: number; z: number } | null = null, a: number | null = null;
  return (dt, pet) => {
    const h = hero(), d = Math.hypot(h.x - stump.x, h.z - stump.z);
    const moved = last ? Math.hypot(h.x - last.x, h.z - last.z) : 0;
    last = { x: h.x, z: h.z };
    if (busy() || d > (a === null ? PLAY.near : PLAY.leave)) { still = 0; a = null; return null; }
    if (a === null) {
      still = moved > 0.02 ? 0 : still + dt;
      if (still < PLAY.still) return null;
      a = Math.atan2(pet.x - stump.x, pet.z - stump.z);   // from where it stands round the ring
    }
    a += PLAY.turn * dt;
    return { x: stump.x + Math.sin(a) * PLAY.r, z: stump.z + Math.cos(a) * PLAY.r };
  };
}

/** rad between the three places of the dance on the ring; s the bear stays on each; m it is on a place this near. */
export const DANCE = { step: 0.9, stay: 0.4, on: 0.5 } as const;

/**
 * Zheleyka remembers her dance (PLAY-53, src/worlds/sweet/dance.ts): when the bear walks after her and the Sweet Land
 * keeps a dance (`order`, its tiles' indices), she does not run round the ring but hops the dance on it - three places
 * on the ring, the middle one toward the heroine, as the tiles lie - in its order, again and again, while she stands by
 * the stump as for the ring's play. `began` is called each time the dance starts (the cat's word, once a visit, is the
 * hub's), `stepped` each time the bear has stood on a place (the tile it stands for). Pure, as ringPlay.
 */
export function dancePlay(stump: { x: number; z: number }, hero: () => { x: number; z: number }, busy: () => boolean,
  order: readonly number[], began: () => void = () => {}, stepped: (tile: number) => void = () => {}): PetSteer {
  let still = 0, last: { x: number; z: number } | null = null, mid: number | null = null, k = 0, stay = 0;
  const place = (i: number) => { const a = mid! + (i - 1) * DANCE.step; return { x: stump.x + Math.sin(a) * PLAY.r, z: stump.z + Math.cos(a) * PLAY.r }; };
  return (dt, pet) => {
    const h = hero(), d = Math.hypot(h.x - stump.x, h.z - stump.z);
    const moved = last ? Math.hypot(h.x - last.x, h.z - last.z) : 0;
    last = { x: h.x, z: h.z };
    if (busy() || d > (mid === null ? PLAY.near : PLAY.leave)) { still = 0; mid = null; return null; }
    if (mid === null) {
      still = moved > 0.02 ? 0 : still + dt;
      if (still < PLAY.still) return null;
      mid = Math.atan2(h.x - stump.x, h.z - stump.z); k = 0; stay = 0;
      began();
    }
    const to = place(order[k % order.length]);
    if (Math.hypot(pet.x - to.x, pet.z - to.z) < DANCE.on) { stay += dt; if (stay >= DANCE.stay) { stay = 0; stepped(order[k % order.length]); k++; } } else stay = 0;
    return to;
  };
}
