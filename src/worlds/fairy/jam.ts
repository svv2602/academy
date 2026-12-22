import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { worldState } from '../../core/save';
import { cardsBusy } from '../../ui/choice-card';
import type { Game } from '../../game/context';
import { dailyDay } from '../../game/daily-find';
import { ERRAND_HOLD, errandHold } from '../../game/errand-play';
import { lastDone } from '../../game/errand-rule';
import { markOf } from '../../game/marks';
import type { WorldState } from '../../core/save';

/**
 * The fox's jam (the customer's «ок, делаем так» of 2026-12-21 to the lead's table): on a later day than the one she
 * gathered the berries for the fox (the errand `berries`, ./errands.ts), the fox, as she comes near, gives her a jar of jam
 * from them - one treat more at «Моя галявина» (`worlds.glade.treats`, src/worlds/glade/kitchen-rules.ts: the guests and
 * the pets there are treated with it) - and says so. Once for each day of the berries (the world's flag `fox_jam_<that
 * day>`). Under ?debug only once the walkthrough lets the errands go (`errandHold`), as the errands.
 */
/** The world's flag of the jar given for the berries of `day`. */
export const jamFlag = (day: string) => `fox_jam_${day}`;
/** m: with her this near the fox gives it. */
export const JAM_R = 2.6;
/** As src/worlds/glade/kitchen-rules.ts TREATS_MAX (./jam.test.ts holds them equal): not imported, a world's code is its own chunk. */
export const GLADE_TREATS_MAX = 9;

/** The day of the berries a jar of jam is due for on `today`; null - none due. Pure. */
export function jamDue(ws: Partial<WorldState>, today: string): string | null {
  const d = lastDone((key) => markOf(ws, key), 'berries');
  return d && today > d && ws.flags?.[jamFlag(d)] !== true ? d : null;
}

/** One treat more at the glade (a whole number up to GLADE_TREATS_MAX; a damaged count reads 0). Pure over the field. */
export function addTreat(glade: Record<string, unknown>): void {
  const n = glade.treats, have = Number.isInteger(n) && (n as number) >= 1 && (n as number) <= GLADE_TREATS_MAX ? (n as number) : 0;
  glade.treats = Math.min(GLADE_TREATS_MAX, have + 1);
}

export interface Jam {
  update(): void;
  readonly debug: { due(): string | null; given(): number };
}

/** `fox()` - where the fox stands now (null - not in the world now); `held()` - the world's own reason to wait (its scene). */
export function createJam(g: Game, fox: () => { pos: THREE.Vector3; emoji: string } | null, held: () => boolean): Jam {
  const ws = g.ws;
  let given = 0;
  return {
    update() {
      if (errandHold.held || g.busy || cardsBusy() || held()) return;
      const d = jamDue(ws, dailyDay());
      if (!d) return;
      const f = fox(), hp = g.hero.root.position;
      if (!f || Math.hypot(f.pos.x - hp.x, f.pos.z - hp.z) > JAM_R) return;
      ws.flags[jamFlag(d)] = true;
      addTreat(worldState(g.save, 'glade') as unknown as Record<string, unknown>);
      g.persist();
      given++;
      sfx('good');
      g.sparks.burst(g.above(f.pos, 1.1), '#ff9fb8', 18, 1.6);
      void g.speech.line('fox_jam', 'story', ERRAND_HOLD, f.emoji);
    },
    debug: { due: () => jamDue(ws, dailyDay()), given: () => given },
  };
}
