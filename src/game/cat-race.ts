/**
 * The catch-up with the cat (the customer's word of 2026-12-16): she runs through six
 * lights along the paths, the cat runs after her. Nothing is lost and nothing is timed: caught, the cat sits a moment and
 * she runs on; the lights passed stay passed. The boost is free while the run lasts and only then - it is asked of the
 * running game each frame, never stored, so any end of the run (a task, another world, a reload) ends it.
 *
 * Here: the rules of one run (pure), the day's marks in the save and the seam by which the cat and the boost learn of the
 * run. The world draws it (src/worlds/fairy/cat-race-play.ts).
 */
import type { Save } from '../core/save';
import type { Game } from './context';

export const CAT_RACE = {
  /** m/s of the cat: between her run (5.4) and her boosted run (8.6). */
  speed: 6,
  /** m/s of the cat coming round to dance at the end: it may be far behind a boosted run. */
  gladSpeed: 11,
  /** s the cat sits at the start and after it has touched her - and then until she is `headM` m away. */
  readyS: 1.2,
  restS: 2,
  /** s the two of them are glad at the end. */
  cheerS: 4,
  /** m: the cat touches her; a light is passed. */
  catchM: 0.9,
  headM: 3,
  lightM: 1.5,
  /** m: the cat this far behind calls after her, once a run. */
  farM: 9,
  /** m off the way of the lights: the run is left, quietly. */
  leaveM: 11,
  reward: 3,
  /** The camera of a run: so far and so steep that the cat running behind her is in the frame (m, rad). */
  camM: 11,
  camPitch: 0.75,
} as const;

export interface XZ { readonly x: number; readonly z: number }

export type RacePhase = 'ready' | 'run' | 'rest' | 'cheer' | 'over';
export type RaceEvent = 'go' | 'light' | 'catch' | 'far' | 'finish' | 'quit';

/** m from `p` to the line through `way`. */
export function offWay(way: readonly XZ[], p: XZ): number {
  let best = Infinity;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t));
  }
  return best;
}

export interface CatRun {
  readonly phase: RacePhase;
  /** The light burning now: its number from 0; the number of lights once all are passed. */
  readonly light: number;
  /** One frame: where she and the cat are; `blocked` - a talk, a task, a scene took the game. */
  step(dt: number, her: XZ, cat: XZ, blocked: boolean): RaceEvent[];
}

export function createRun(lights: readonly XZ[], way: readonly XZ[]): CatRun {
  let phase: RacePhase = 'ready', light = 0, t = 0, called = false;
  return {
    get phase() { return phase; },
    get light() { return light; },
    step(dt, her, cat, blocked) {
      if (phase === 'over') return [];
      if (blocked || (phase !== 'cheer' && offWay(way, her) > CAT_RACE.leaveM)) {
        const said: RaceEvent[] = phase === 'cheer' ? [] : ['quit'];
        phase = 'over';
        return said;
      }
      t += dt;
      if (phase === 'cheer') { if (t >= CAT_RACE.cheerS) phase = 'over'; return []; }
      const out: RaceEvent[] = [];
      // a light is passed whatever the cat does meanwhile
      if (Math.hypot(her.x - lights[light].x, her.z - lights[light].z) < CAT_RACE.lightM) {
        light++;
        if (light >= lights.length) { phase = 'cheer'; t = 0; return ['light', 'finish']; }
        out.push('light');
      }
      const gap = Math.hypot(her.x - cat.x, her.z - cat.z);
      if (phase === 'ready' || phase === 'rest') {
        // the cat sits and looks on until she runs: standing, she is never touched
        if (t >= (phase === 'ready' ? CAT_RACE.readyS : CAT_RACE.restS) && gap > CAT_RACE.headM) { if (phase === 'ready') out.push('go'); phase = 'run'; t = 0; }
      } else if (gap < CAT_RACE.catchM) {
        phase = 'rest'; t = 0; out.push('catch');
      } else if (!called && gap > CAT_RACE.farM) {
        called = true; out.push('far');
      }
      return out;
    },
  };
}

/** The stars of the first run of `day` played to its end; 0 - given already, or the clock turned back. */
export function raceReward(s: Pick<Save, 'catRace'>, day: string): number {
  const m = s.catRace ?? {};
  s.catRace = { ...m, played: true };
  if (m.paid !== undefined && m.paid >= day) return 0;
  s.catRace.paid = day;
  return CAT_RACE.reward;
}

/** Whether the cat still asks by itself: never played, not asked this day, a first request of a resident done. */
export function raceAsks(s: Pick<Save, 'catRace'>, day: string, helped: boolean): boolean {
  const m = s.catRace;
  return helped && !m?.played && !(m?.asked !== undefined && m.asked >= day);
}

/** The walkthrough's lever (`__game.catRace`, ?debug only): the game never pulls it. Held: no ball, no card. */
export const catRaceState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };

/** What the cat does in a run: go to her at a speed, sit, or be glad beside her. */
export type CatMood = 'chase' | 'sit' | 'glad';

/** The run as the rest of the game sees it: the boost (src/game/player.ts) and the cat (src/game/companion.ts). */
export interface CatRaceHost {
  /** A run is on: the boost costs nothing. */
  free(): boolean;
  /** What the cat does now; null - it walks beside her as always. */
  cat(): CatMood | null;
}

const hosts = new WeakMap<Game, CatRaceHost>();
export const catRaceOf = (g: Game): CatRaceHost | undefined => hosts.get(g);
export function setCatRace(g: Game, host: CatRaceHost | null): void {
  if (host) hosts.set(g, host); else hosts.delete(g);
}
