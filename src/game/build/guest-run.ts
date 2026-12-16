/**
 * A little guest on its way (./guests.ts has the figures): the step towards a place and the length of a meal - shared by
 * the guests of «Моя галявина» (src/worlds/glade/visitors.ts) and the forest's carrot (src/worlds/forest/carrot-play.ts),
 * and the forest's short visit: it comes, eats, hops round, is glad where it ate and leaves. Game time only, nothing saved.
 */
import type * as THREE from 'three';
import { JOY_S, type Guest } from './guests';

/** s of eating. */
export const EAT_S = 2.4;

/** A step of `speed * dt` towards (to.x, to.z) over the ground: the heading it walks, or null - it is there. */
export function stepTowards(pos: THREE.Vector3, to: { x: number; z: number }, speed: number, dt: number, ground: (x: number, z: number) => number): number | null {
  const dx = to.x - pos.x, dz = to.z - pos.z, d = Math.hypot(dx, dz);
  if (d < 0.05) return null;
  const s = Math.min(d, speed * dt);
  pos.set(pos.x + (dx / d) * s, 0, pos.z + (dz / d) * s);
  pos.y = ground(pos.x, pos.z);
  return Math.atan2(dx, dz);
}

export type VisitPhase = 'gone' | 'come' | 'eat' | 'round' | 'back' | 'joy' | 'leave';
export interface VisitPlan {
  /** Where it comes from (and goes back to), where it eats. */
  from: { x: number; z: number }; at: { x: number; z: number };
  /** What it eats: it turns to it at the meal (without - it stays as it came). */
  look?: { x: number; z: number };
  ground(x: number, z: number): number;
  speed: number;
  /** m round its friend it hops; s of the hops; s of the joy after them. */
  ring: number; roundS: number;
  /** m: with its friend further than this from the meal it hops round the meal's place. */
  near: number;
}
export interface VisitHooks { arrived?(): void; eaten?(): void; glad?(): void; gone?(): void }

export function createGuestVisit(guest: Guest, plan: VisitPlan, hooks: VisitHooks = {}) {
  let phase: VisitPhase = 'gone', t = 0, angle = 0, heading = 0;
  const pos = guest.root.position, round = { x: 0, z: 0 };
  guest.root.visible = false;
  const go = (next: VisitPhase) => { phase = next; t = 0; };
  const face = (to: { x: number; z: number }) => { heading = Math.atan2(to.x - pos.x, to.z - pos.z); };
  return {
    get phase() { return phase; },
    start() {
      pos.set(plan.from.x, plan.ground(plan.from.x, plan.from.z), plan.from.z);
      guest.root.visible = true; go('come');
    },
    stop() { go('gone'); guest.root.visible = false; },
    /** `friend` - whom it is glad to see (she): it hops round her and turns to her. */
    update(dt: number, friend: { x: number; z: number }) {
      if (phase === 'gone') return;
      t += dt;
      const close = Math.hypot(friend.x - plan.at.x, friend.z - plan.at.z) < plan.near;
      if (phase === 'come' || phase === 'leave') {
        const h = stepTowards(pos, phase === 'come' ? plan.at : plan.from, plan.speed, dt, plan.ground);
        if (h !== null) heading = h;
        else if (phase === 'come') { if (plan.look) face(plan.look); go('eat'); hooks.arrived?.(); }
        else { guest.root.visible = false; go('gone'); hooks.gone?.(); return; }
      } else if (phase === 'eat') {
        if (t >= EAT_S) { hooks.eaten?.(); angle = Math.atan2(pos.z - (close ? friend.z : plan.at.z), pos.x - (close ? friend.x : plan.at.x)); go('round'); }
      } else if (phase === 'round') {
        const c = close ? friend : plan.at;
        angle += (dt * Math.PI * 2) / plan.roundS;
        round.x = c.x + Math.cos(angle) * plan.ring; round.z = c.z + Math.sin(angle) * plan.ring;
        heading = stepTowards(pos, round, plan.speed * 1.6, dt, plan.ground) ?? heading;
        if (t >= plan.roundS) go('back');
      } else if (phase === 'back') {
        // glad where it ate, not where its ring happened to end
        const h = stepTowards(pos, plan.at, plan.speed * 1.6, dt, plan.ground);
        if (h !== null) heading = h;
        else { face(friend); go('joy'); hooks.glad?.(); }
      } else if (phase === 'joy') {
        face(friend);
        if (t >= JOY_S * 2) go('leave');
      }
      guest.root.rotation.y = heading;
      guest.pose(phase === 'eat' ? 'eat' : phase === 'joy' ? 'joy' : 'hop', t);
    },
  };
}
