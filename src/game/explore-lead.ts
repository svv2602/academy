import * as THREE from 'three';
import { speaking } from '../core/audio';
import type { Save } from '../core/save';
import type { Game } from './context';
import { knownWorlds, type ArtifactWorld } from './artifacts';
import { archState, wayOn } from './arch';
import { exploreOf, fullyExplored, type Explored } from './explore';
import { itemsOf, type Picture } from './collections';
import { guideState } from './guide-rule';
import { exploreRowShows, setExploreRow, setPictureChip } from '../ui/explore';
import { pictureView } from '../ui/picture';
import { pictureNow } from '../ui/explore-word';
import { askOf, askStage, remindDue, remindNow } from './potion-ask';
import type { SpokenKey } from '../ui/strings';
import { offers, type OfferKind } from './offers';
import { wingsNow } from './world-wings';
import { wingsLead } from './wings-lead';
import { PARTY_WORD, partyOn, withParty } from './final-party';

/**
 * The cat after the final, and the key's row under the counters.
 *
 * First the party, where the world has a flight (./final-party.ts): while it is on nothing here is said or shown.
 *
 * The next arch wakes by the world's picture (./arch.ts, the customer's word of 2026-12-16): once the final is played and
 * the picture is not set, one thing is left, and it is shown without reading - the picture itself under the counters,
 * the pieces found on their cells and «3 з 6» (../ui/explore.ts; a tap on it shows the way as a tap on the cat does). The
 * cat says so right after the final, in place of «walk around» (`finaleWord`), and once every time she comes into the
 * world - before any other offer of the game (`path`, ./offers.ts) -, and again when tapped; its sparkles lead to the
 * nearest piece
 * not found, then to the easel. The hub with such an arch dozing shows the same picture (the cat's word there is the
 * hub's own, src/worlds/hub). The picture set - `explore_woke` once, after the living picture is closed (its bubble lies
 * out of sight under it, ../ui/picture.ts), and the sparkles lead to the way to the Tree. After the last world, while the
 * feast at the Tree is due (./arch.ts `wayOn`), they lead there too.
 * Every point of the key (./explore.ts) - `explore_full`, once; the points are hers to look for or not.
 *
 * A resident's ask of a potion (./potion-ask.ts): as she comes into its world once the potion can be brewed, after a
 * hint, the cat reminds her (`remember_<who>`, once) and the sparkles lead to the resident until it has asked.
 *
 * The wings of the world (./world-wings.ts) short of their potion (./potion-wish.ts `wingsWish`, the customer's «ок, делаем»
 * of 2026-12-14): the sparkles lead to the way to the Tree (its arch, where the world has one - the sea has none) - the
 * cauldron is there, the hub leads on to it; first to a mysterious star while the star dust of its recipe is short
 * (./wings-lead.ts); the potion in her stock, they lead back to the resident with the wings.
 */

/** The cat's words (keys of its lines); `woke` and `full` are also the flags that mark them said, in the world's part of the save. */
export const EXPLORE_WORDS = { picture: 'explore_picture', woke: 'explore_woke', full: 'explore_full' } as const;
/** s between two counts of the points (read from the save, nothing pushed). */
const EVERY = 0.5;

export { archState };

/** The picture still to set, as the screen shows it: whose, its cells found, and whether all are (time for the easel). */
export interface Waiting { world: string; picture: Picture; found: readonly number[]; of: number; ready: boolean }

/** The picture of the world `w` as it is left: the cells of its pieces found (set or lying by the easel). */
export function waitingOf(save: Save, w: ArtifactWorld): Waiting | null {
  if (!w.collect?.picture || archState(save, w) !== 'picture') return null;
  const ids = itemsOf(w.collect, 'piece'), taken = (save.worlds[w.id] as { found?: number[] } | undefined)?.found ?? [];
  const found = ids.flatMap((id, cell) => (taken.includes(id) ? [cell] : []));
  return { world: w.id, picture: w.collect.picture, found, of: ids.length, ready: found.length === ids.length };
}

export interface ExploreLead {
  /** The count of the points and the cat's words, once she is free to move. */
  update(dt: number, canMove: boolean): void;
  /** Where the sparkles lead after the final (and to a resident with an ask, or for the wings); null - nowhere of its own. */
  leading(): THREE.Vector3 | null;
  /** The world played explored (null: a world off the shelf - the hub). */
  explored(): Explored | null;
  /** The final is over, its last scene too: the word of the picture left, or - none left - the world's own `free`. */
  finaleWord(free: SpokenKey): Promise<void>;
  /** The picture shown under the counters now (the world's, or in the hub the one its dozing arch waits for). */
  waiting(): Waiting | null;
}

/** What the world gives that the game does not hold. */
export interface ExploreWorld {
  /** The world's characters where they stand (BuiltWorld.npcs): the sparkles lead to a resident with an ask. */
  npcs?(): readonly { def: { id: string }; pos: THREE.Vector3 }[];
  /** Where the way back to the Great Tree is (its arch's spot, `*to_tree`); null - the world has none. */
  treeWay?(): THREE.Vector3 | null;
  /** The point to walk to on the way from `from` to `to` where no straight way leads (BuiltWorld.way); null - straight. */
  way?(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 | null;
}

const installed = new WeakMap<Game, ExploreLead>();
/** The key's part in the world, once installed (src/main.ts); the loop updates it (src/game/loop.ts). */
export const exploreLeadOf = (g: Game): ExploreLead | undefined => installed.get(g);

export function installExploreLead(g: Game, world: ExploreWorld): ExploreLead {
  let since = EVERY, partying = false, now: Explored | null = null, left: Waiting | null = null, of: string | null = null;
  /** The world whose entry has had the word of its picture (once by itself each time she comes). */
  let toldIn: string | null = null;
  const shelf = () => knownWorlds().filter((w) => w.shelf !== undefined).sort((a, b) => a.shelf! - b.shelf!);
  const meta = () => shelf().find((w) => w.id === g.worldId) ?? null;
  const count = () => {
    const w = meta();
    if (of !== g.worldId) toldIn = null;
    now = w ? exploreOf(g.save, w) : null; of = g.worldId;
    left = null;
    for (const o of g.worldId === 'hub' ? shelf() : w ? [w] : []) if ((left = waitingOf(g.save, o))) break;
    // the picture takes the place of the row of the points while it is the one thing left
    setExploreRow(!left && exploreRowShows(now, g.ws.final === true) ? now : null);   // the row hidden until the first point is got
    setPictureChip(partying ? null : left, () => guideState.ask());
  };
  // marked told only when it really starts: the guard (./offers.ts) may hold it, a line the planner turns away is asked again
  // `still`: a word waiting for its moment is dropped once it is no longer true (the picture set meanwhile)
  const say = (key: SpokenKey, told: () => void, still?: () => boolean, offer: Extract<OfferKind, 'word' | 'path'> = 'word') => g.speech.later(key, 6000, { life: Infinity, still, offer, then: (said) => { if (said) told(); } });
  const mark = (flag: string) => () => { g.ws.flags[flag] = true; g.persist(); };
  const near = new THREE.Vector3();
  /** To `p`, by the world's way to it where no straight one leads. */
  const toward = (p: THREE.Vector3) => near.copy(world.way?.(g.hero.root.position, p) ?? p);
  /** The nearest piece of the picture not found; all found - the easel. */
  const piece = (): THREE.Vector3 | null => {
    const hp = g.hero.root.position;
    let best: THREE.Vector3 | null = null, d = Infinity;
    for (const i of g.collect.items) {
      if (i.kind !== 'piece' || i.taken) continue;
      const k = Math.hypot(i.pos.x - hp.x, i.pos.z - hp.z);
      if (k < d) { d = k; best = i.pos; }
    }
    return best ?? g.easel.goal();
  };
  const api: ExploreLead = {
    update(dt, canMove) {
      const party = partyOn(g);
      if (of !== g.worldId || party !== partying || (since += dt) >= EVERY) { since = 0; partying = party; count(); }
      pictureNow.key = party ? PARTY_WORD : left && left.world === g.worldId ? EXPLORE_WORDS.picture : null;
      // the party after the final: its own word only, no offer of the game beside it; what is left here comes after it
      if (party) { offers.path(true); return; }
      const w = meta(), state = w ? archState(g.save, w) : null;
      // the word of the way on not said yet: the other offers of the game wait after it (./offers.ts)
      offers.path(!!w && ((state === 'picture' && toldIn !== w.id) || (state === 'woke' && g.ws.flags[EXPLORE_WORDS.woke] !== true)));
      // the living picture over the screen covers the bubble: a word said under it would be heard only
      if (!w || !now || !canMove || g.busy || !g.started() || speaking() || pictureView.open) return;
      const f = g.ws.flags;
      // the way on first: the picture left undone, or the arch it woke
      if (state === 'picture' && toldIn !== w.id) { say(EXPLORE_WORDS.picture, () => { toldIn = w.id; }, () => archState(g.save, w) === 'picture' && toldIn !== w.id, 'path'); return; }
      if (state === 'woke' && f[EXPLORE_WORDS.woke] !== true) { say(EXPLORE_WORDS.woke, mark(EXPLORE_WORDS.woke), () => archState(g.save, w) === 'woke', 'path'); return; }
      // a hint remembered: the potion its resident wanted can be brewed now
      const a = askOf(g.worldId);
      // the reminder is marked told only when it really starts (the guard may hold it: ./offers.ts)
      if (a && remindDue(g.save, g.ws, a)) {
        g.speech.later(`remember_${a.who}` as SpokenKey, 6000, { life: Infinity, offer: 'word', then: (said) => { if (said) { remindNow(g.save, g.ws, a); g.persist(); } } });
        return;
      }
      if (fullyExplored(now) && f[EXPLORE_WORDS.full] !== true) say(EXPLORE_WORDS.full, mark(EXPLORE_WORDS.full));
    },
    leading() {
      // the road to what has just opened - the arch woken, the feast at the Tree: before every wish
      const w = meta(), state = w ? wayOn(g.save, w) : null, tree = state === 'woke' || state === 'tree' ? world.treeWay?.() ?? null : null;
      if (tree) return toward(tree);
      // after the cat's reminder, to the resident until it has asked (./potion-ask.ts)
      const a = askOf(g.worldId), f = g.ws.flags;
      if (a && f[`potion_told_${a.who}`] === true && f[`potion_asked_${a.who}`] !== true && askStage(g.save, a) === 'ask') {
        const n = world.npcs?.().find((x) => x.def.id === a.who);
        if (n) return toward(n.pos);
      }
      // the picture: the one thing left, before any other wish
      const goal = state === 'picture' ? piece() : null;
      if (goal) return toward(goal);
      // the wings short of their potion (./wings-lead.ts): a find of the recipe, the way to the Tree, or
      // the potion got - back to the resident with the wings
      const o = wingsNow.offer;
      if (!o) return null;
      const out = g.collect.unfound();
      const p = wingsLead(g.save, g.worldId, o, {
        hero: g.hero.root.position, finds: g.collect.items.filter((i) => !i.taken && out.includes(i.pos)).map((i) => ({ kind: i.kind, pos: i.pos })),
        tree: world.treeWay?.() ?? null, resident: world.npcs?.().find((x) => x.def.id === o.who)?.pos ?? null,
      });
      return p ? toward(p) : null;
    },
    async finaleWord(free) {
      const w = meta();
      if (of !== g.worldId) count();
      if (!w || archState(g.save, w) !== 'picture') { await g.speech.line(free, 'hint', 6000); return; }
      if (toldIn === w.id) return;   // it has said it by itself meanwhile
      toldIn = w.id;
      offers.path(false); offers.took('path');
      await g.speech.line(EXPLORE_WORDS.picture, 'hint', 6000);
    },
    explored: () => { if (of !== g.worldId) count(); return now; },
    waiting: () => { if (of !== g.worldId) count(); return left; },
  };
  installed.set(g, api);
  return api;
}

/**
 * The end of a world's final: its last scenes, the party where the world has a flight, then the cat's word. Refused, the
 * party leaves the word to the lead (`update`): it comes at her next quiet moment, not into what she is doing.
 */
export async function afterFinale(g: Game, scenes: () => Promise<unknown>, free: SpokenKey): Promise<void> {
  const how = await withParty(g, scenes);
  if (how === 'none' || how === 'flown') await finaleWord(g, free);
}
/**
 * The cat's word once a world's final and its last scene are over - the one place every world calls: the picture left
 * undone, else the world's own `free` («walk around»). What is to come between the final and this word comes before the call.
 */
export const finaleWord = (g: Game, free: SpokenKey): Promise<unknown> => exploreLeadOf(g)?.finaleWord(free) ?? g.speech.line(free, 'hint', 6000);
