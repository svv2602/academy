import type { Actor } from './actor';

/**
 * What the heroine does with her hands (the customer's word of 2026-12-08: the poses of the Universal Animation Library -
 * planting, watering, picking, drinking, opening a chest, a nod, picking up): a few clips played once one after another
 * by the game names of src/game/hero.ts, while she stands. The heroine's frame (./player.ts) gives her no clip of its own
 * meanwhile (`acting`), and a move or a jump, or the controls taken, ends it at once: she is never held by a pose.
 * Nothing is saved. A clip she does not have is passed over (a test model, an older build).
 */
export interface HeroActs {
  /**
   * Plays `names` once each, one after another, then Idle; `at` - she turns to face it first; `keep` - the controls taken
   * do not end it (a screen that holds the game: the shop pauses it), only a move or a jump.
   */
  perform(names: readonly string[], at?: { x: number; z: number }, keep?: boolean): void;
  /** Whether a pose of these plays now. */
  readonly acting: boolean;
  /** Whether the pose playing outlasts the controls taken (`keep`). */
  readonly keep: boolean;
  /** Ends the pose at once (a move, a jump, the controls taken): her frame plays its own clip again. */
  stop(): void;
  /** `dt` s of the frame: the next clip when one ends. */
  update(dt: number): void;
  /**
   * She turns to face the camera and stays so (`true`: the screens that dress her - the start screen, the shop - show her
   * face, not her back), also while the game is paused; `false` - she turns back to where she faced before.
   */
  faceCamera(on: boolean): void;
  /** Whether she is held facing the camera (`faceCamera`): her frame turns her to it each frame. */
  readonly facing: boolean;
  /**
   * She carries something in her hands for `who` (a scene: the caterpillar's leaf, a sprout, the crown) while `on`: her
   * standing and walking are played by the carrying clips (src/game/hero.ts CARRY_NAMES) while any scene asks for it.
   */
  carry(who: string, on: boolean): void;
  /** Whether any scene has her carry now. */
  readonly carrying: boolean;
}

export function createHeroActs(hero: Actor): HeroActs {
  let queue: string[] = [], left = 0, facing = false, before = 0, keep = false;
  const carriers = new Set<string>();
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
    perform(names, at, k = false) {
      keep = k;
      if (at) { const p = hero.root.position; hero.heading = Math.atan2(at.x - p.x, at.z - p.z); hero.root.rotation.y = hero.heading; }
      queue = [...names]; next();
    },
    get acting() { return left > 0; },
    get keep() { return keep; },
    stop() { queue = []; left = 0; },
    faceCamera(on) {
      if (on && !facing) { facing = true; before = hero.heading; }
      else if (!on && facing) { facing = false; hero.heading = before; hero.root.rotation.y = before; }
    },
    get facing() { return facing; },
    carry(who, on) { if (on) carriers.add(who); else carriers.delete(who); },
    get carrying() { return carriers.size > 0; },
    update(dt) {
      if (left <= 0) return;
      if ((left -= dt) <= 0) next();
    },
  };
}

/** The acts of the heroine of the game played (set by ./player.ts as it is made; a world's code asks for a pose here). */
export const heroActs: { now: HeroActs | null } = { now: null };
/**
 * For the screens that dress her (the start screen, the shop): she faces the camera while one is open (`true`), and
 * turns back as she was (`false`).
 */
export const faceCamera = (on: boolean) => heroActs.now?.faceCamera(on);
/** A short nod (the library's Yes): her answer to a choice made - on the start screen, in the shop, «Так!» on a card. */
export const cheer = () => heroActs.now?.perform(['Nod'], undefined, true);
/**
 * Plays a pose of the heroine (`names`, the game names of her clips), if her frame is there; `keep` - a panel or a scene
 * that takes the controls right after does not end it (HeroActs.perform).
 */
export const perform = (names: readonly string[], at?: { x: number; z: number }, keep = false) => heroActs.now?.perform(names, at, keep);
/** Has her carry something in her hands for the scene `who` (`on`), or no longer (see HeroActs.carry). */
export const carry = (who: string, on: boolean) => heroActs.now?.carry(who, on);
