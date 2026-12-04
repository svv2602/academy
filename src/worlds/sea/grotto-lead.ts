/**
 * Iskorka leads to the grotto (PLAY-58, the deferred episodes of the worlds: the customer's word of 2026-12-04 «Всё
 * сразу», the lead's «да» of 2026-12-04 with her conditions). Once her chain is done and while the grotto behind the
 * seaweed is not found (./secrets.ts `sea_grotto`), she swims from her home by the trench along the way to the reef, off
 * it to the grotto's curtain and through it, the heroine after her; inside, before the shell with its pearl, her lantern
 * flashes. She never finds the grotto herself: only the heroine does, near the shell, by the secret's own code.
 *
 * The thresholds (the lead's condition 3, all in game seconds and metres):
 * - the heroine farther than LAG_R from her: she stops and turns to look (`wait`); nearer than CATCH_R - on again;
 * - waiting WAIT_MAX_S without the heroine coming near, or inside INSIDE_MAX_S without the grotto found: over (`waited`);
 * - the heroine farther than AWAY_R from her: over (`away`); the grotto found: she stays FOUND_S glad, then back;
 * - over, she swims back home along the way at BACK_SPEED; farther than SNAP_R from the heroine she is home at once.
 * So she never stays at the curtain: at most WAIT_MAX_S + the way back, or INSIDE_MAX_S + the way back.
 *
 * Her model has the clips Idle and Talk only (tools/clips.mjs keeps what the code names): she moves, she does not swim
 * by a clip. Here the way and the course of a lead, pure; the world wires them to her figure, her voice, the sparks and
 * the curtain (./grotto-lead-play.ts).
 */
import { GROTTO, PATHS, ZONES, type Place } from './layout';
import { grottoOf } from './secrets';

/** Where she stands at home: ./index.ts FRIENDS iskorka (the test compares). */
export const LEAD_HOME = { x: ZONES.trench.x + 2, z: ZONES.trench.z + 2 } as const;
/** m: the reach of her talk (src/game/talk-spot.ts, the default r). */
export const TALK_R = 3.0;
/** m from her home: the heroine between these for a lead to start - out of the reach of her talk, near her. */
export const OFFER_IN = TALK_R + 1, OFFER_R = 8;
/** s of game time: a calm screen, the heroine in the ring, before she starts. */
export const CALM_S = 1.5;
/** m/s of game time: her pace ahead of the heroine (whose top speed is 5.4, src/core/tuning.ts), and back home. */
export const LEAD_SPEED = 3.2, BACK_SPEED = 5;
/** m: the heroine farther than LAG_R - she waits; nearer than CATCH_R - she goes on. */
export const LAG_R = 8, CATCH_R = 5;
/** s of game time: waiting on the way, and inside, before it is over. */
export const WAIT_MAX_S = 20, INSIDE_MAX_S = 30;
/** m: the heroine this far from her - over. */
export const AWAY_R = 25;
/** s of game time glad after the grotto is found; between the flashes of her lantern inside. */
export const FOUND_S = 2.5, GLOW_S = 1.2;
/** m: on the way back, the heroine farther than this - she is home at once (out of sight). */
export const SNAP_R = 20;
/** m: inside, she waits this far before the shell, toward the opening (the heroine finds it within FIND_R = 1.3 of it). */
export const BEFORE_SHELL = 1.6;
/** m: before the curtain, the point her way turns in. */
export const BEFORE_CURTAIN = 2.5;

/** The way between the reef and the trench (./layout.ts PATHS): its point between them, where she turns off to the grotto. */
export function reefTurn(): Place {
  const p = PATHS.find((w) => w.includes(ZONES.reef) && w.includes(ZONES.trench));
  if (!p || p.length < 3) throw new Error('the sea has no way of three points between the reef and the trench');
  return p[1];
}

/** Her way: home, the turn on the way to the reef, before the curtain, the curtain's middle, inside before the shell. */
export function leadWay(): Place[] {
  const { opening, pearl } = grottoOf(), fx = Math.sin(GROTTO.face), fz = Math.cos(GROTTO.face);
  return [
    { ...LEAD_HOME }, reefTurn(),
    { x: opening.x + fx * BEFORE_CURTAIN, z: opening.z + fz * BEFORE_CURTAIN },
    { ...opening },
    { x: pearl.x + fx * BEFORE_SHELL, z: pearl.z + fz * BEFORE_SHELL },
  ];
}

/** The point `s` m along `way`, and the way's heading there. */
export function along(way: readonly Place[], s: number): { x: number; z: number; face: number } {
  let left = Math.max(0, s);
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= l || i === way.length - 1) {
      const k = l > 0 ? Math.min(1, left / l) : 1;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, face: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    left -= l;
  }
  return { ...way[0], face: 0 };
}

/** m: the way's length. */
export const wayLength = (way: readonly Place[]): number => way.slice(1).reduce((n, b, i) => n + Math.hypot(b.x - way[i].x, b.z - way[i].z), 0);

/** home - at home; lead - swimming ahead; wait - stopped for the heroine; inside - before the shell; glad - the grotto found; back - home again. */
export type LeadPhase = 'home' | 'lead' | 'wait' | 'inside' | 'glad' | 'back';
/** Why a lead is over: found, the heroine away, waited too long, something else began, called home, the world left. */
export type LeadEnd = 'found' | 'away' | 'waited' | 'busy' | 'recalled' | 'left';

export interface LeadHost {
  /** Puts her at `at`, looking along `face`; null - at home, looking as she does there. */
  move(at: { x: number; z: number }, face: number | null): void;
  /** One flash of her lantern at `at` (inside, before the shell). */
  glow(at: { x: number; z: number }): void;
  /** She is home at once (a puff of light where she was and at home). */
  pop(from: { x: number; z: number }): void;
}

export interface Lead {
  phase(): LeadPhase;
  at(): { x: number; z: number };
  last(): { end: LeadEnd | null; glows: number; waits: number };
  start(): void;
  /** A frame: `dt` s of game time; the heroine at `hero`; `found` - the grotto's flag; `busy` - a talk, task or scene began. */
  update(dt: number, hero: { x: number; z: number }, o: { found: boolean; busy: boolean }): void;
  /** Over, back home now (whatever calls her to talk, the world left). */
  home(end: LeadEnd): void;
}

export function createLead(host: LeadHost, way: readonly Place[] = leadWay()): Lead {
  const len = wayLength(way);
  let phase: LeadPhase = 'home', s = 0, t = 0, glowT = 0, end: LeadEnd | null = null, glows = 0, waits = 0;
  const pos = () => along(way, s);
  const place = (face?: number) => { const p = pos(); host.move(p, face ?? p.face); };
  const over = (why: LeadEnd) => { end = why; phase = 'back'; t = 0; };
  const atHome = () => { s = 0; phase = 'home'; host.move(way[0], null); };
  const flash = (dt: number) => {
    if ((glowT -= dt) > 0) return;
    glowT = GLOW_S; glows++;
    host.glow(pos());
  };
  return {
    phase: () => phase,
    at: () => { const p = pos(); return { x: p.x, z: p.z }; },
    last: () => ({ end, glows, waits }),
    start() {
      if (phase !== 'home') return;
      phase = 'lead'; s = 0; t = 0; glowT = 0; end = null; glows = 0; waits = 0;
    },
    home(why) {
      if (phase === 'home') return;
      end = why;
      host.pop(pos());
      atHome();
    },
    update(dt, hero, o) {
      if (phase === 'home') return;
      const p = pos(), d = Math.hypot(hero.x - p.x, hero.z - p.z), toHero = Math.atan2(hero.x - p.x, hero.z - p.z);
      if (phase !== 'back' && phase !== 'glad') {
        if (o.found) { end = 'found'; phase = 'glad'; t = 0; glowT = 0; }
        else if (o.busy) over('busy');
        else if (d > AWAY_R) over('away');
      }
      switch (phase) {
        case 'lead':
          if (d > LAG_R) { phase = 'wait'; t = 0; waits++; place(toHero); break; }
          s = Math.min(len, s + LEAD_SPEED * dt);
          if (s >= len) { phase = 'inside'; t = 0; glowT = 0; }
          place();
          break;
        case 'wait':
          place(toHero);
          if (d <= CATCH_R) phase = 'lead';
          else if ((t += dt) > WAIT_MAX_S) over('waited');
          break;
        case 'inside':
          // facing out, toward the curtain she came in by
          place(pos().face + Math.PI);
          flash(dt);
          if ((t += dt) > INSIDE_MAX_S) over('waited');
          break;
        case 'glad':
          place(toHero);
          flash(dt);
          if ((t += dt) > FOUND_S) { phase = 'back'; t = 0; }
          break;
        case 'back':
          if (d > SNAP_R) { host.pop(p); atHome(); break; }
          s = Math.max(0, s - BACK_SPEED * dt);
          if (s <= 0) { atHome(); break; }
          place(pos().face + Math.PI);
          break;
      }
    },
  };
}
