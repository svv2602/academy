import type { Actor } from './actor';

/**
 * What the heroine does with her hands (the customer's word of 2026-12-08: the poses of the Universal Animation Library -
 * planting, watering, picking, drinking, opening a chest, a nod, picking up): a few clips played once one after another
 * by the game names of src/game/hero.ts, while she stands. The heroine's frame (./player.ts) gives her no clip of its own
 * meanwhile (`acting`), and a move or a jump, or the controls taken, ends it at once: she is never held by a pose.
 * Nothing is saved. A clip she does not have is passed over (a test model, an older build).
 */
export interface HeroActs {
  /** Plays `names` once each, one after another, then Idle; `at` - she turns to face it first. */
  perform(names: readonly string[], at?: { x: number; z: number }): void;
  /** Whether a pose of these plays now. */
  readonly acting: boolean;
  /** Ends the pose at once (a move, a jump, the controls taken): her frame plays its own clip again. */
  stop(): void;
  /** `dt` s of the frame: the next clip when one ends. */
  update(dt: number): void;
}

export function createHeroActs(hero: Actor): HeroActs {
  let queue: string[] = [], left = 0;
  const next = () => {
    while (queue.length) {
      const name = queue.shift()!, a = hero.action(name);
      if (!a) continue;
      hero.once(name, 'Idle');
      left = a.getClip().duration / (a.timeScale || 1);
      return;
    }
    left = 0;
  };
  return {
    perform(names, at) {
      if (at) { const p = hero.root.position; hero.heading = Math.atan2(at.x - p.x, at.z - p.z); hero.root.rotation.y = hero.heading; }
      queue = [...names]; next();
    },
    get acting() { return left > 0; },
    stop() { queue = []; left = 0; },
    update(dt) {
      if (left <= 0) return;
      if ((left -= dt) <= 0) next();
    },
  };
}

/** The acts of the heroine of the game played (set by ./player.ts as it is made; a world's code asks for a pose here). */
export const heroActs: { now: HeroActs | null } = { now: null };
/** Plays a pose of the heroine (`names`, the game names of her clips), if her frame is there. */
export const perform = (names: readonly string[], at?: { x: number; z: number }) => heroActs.now?.perform(names, at);
