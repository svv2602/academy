import * as THREE from 'three';
import { speaking } from '../core/audio';
import type { Game } from './context';
import { knownWorlds } from './artifacts';
import { STAR_STEPS, exploreOf, fullyExplored, gatesArch, halfExplored, mysteryTotalOf, type Explored } from './explore';
import { setKindsOf } from './collections';
import { twoGoals, type Goal, type GoalPlaces } from './explore-goals';
import { exploreRowShows, setExploreRow } from '../ui/explore';
import { actionShown, actionsNow, cardsBusy, chooseGoal, goalKey, goalNow, withdrawGoal } from '../ui/explore-choice';
import { cardsHeld } from '../ui/choice-card';
import { calmScreen } from './say-later';
import { offers } from './offers';
import { askOf, askStage, remindDue, remindNow } from './potion-ask';
import type { SpokenKey } from '../ui/strings';
import { wingsNow } from './world-wings';
import { wingsLead } from './wings-lead';

/**
 * The explorer's key in the world played (PLAY-36, ./explore.ts): once its final is played and too little of it is
 * explored for the next arch, the cat says so once (`explore_more` - she may never go back to the hub to see the arch
 * doze) and its sparkles lead to the nearest thing not found (a secret, a find, a mysterious star); the half got after
 * that word - `explore_half`; every point - `explore_full`. Each word once, marked by its flag in the world's part of
 * the save. With the parents' free pass, or in the last world (no arch after it), only the last.
 *
 * A resident's ask of a potion (./potion-ask.ts): as she comes into its world once the potion can be brewed, after a
 * hint, the cat reminds her (`remember_<who>`, once) and the sparkles lead to the resident until it has asked.
 *
 * The wings of the world (./world-wings.ts) short of their potion (./potion-wish.ts `wingsWish`, the customer's «ок, делаем»
 * of 2026-12-14): the sparkles lead to the way to the Tree (its arch, where the world has one - the sea has none) - the
 * cauldron is there, the hub leads on to it; first to a mysterious star while the star dust of its recipe is short
 * (./wings-lead.ts); the potion in her stock, they lead back to the resident with the wings.
 */

/** The flags of the three words (the world's own part of the save) - also the keys of the lines. */
export const EXPLORE_WORDS = { more: 'explore_more', half: 'explore_half', full: 'explore_full' } as const;
/** s between two counts of the points (read from the save, nothing pushed). */
const EVERY = 0.5;
/**
 * The two goals after the final while the next arch dozes (./explore-goals.ts, the recommendation of 2026-12-02 taken by
 * the customer): after `explore_more` the cat offers two, the sparkles lead to the one picked, a tap on her says it
 * again, and a goal got that brought a point says `explore_closer`. Her six lines recorded 2026-12-02 (the customer's
 * word «по двум вопросам - да»); off - the cat as before.
 */
export const EXPLORE_GOALS = { on: true };
/** s after a goal is got before the next card. */
const NEXT_OFFER = 3;

export interface ExploreLead {
  /** The count of the points and the cat's word of them, once she is free to move. */
  update(dt: number, canMove: boolean): void;
  /** Where the sparkles lead: the nearest thing not found while the next arch dozes after the final; null else. */
  leading(): THREE.Vector3 | null;
  /** The world played explored (null: a world off the shelf - the hub). */
  explored(): Explored | null;
  /** The cat's words of the goal picked, while the arch dozes (a tap on her says them again); null: none picked. */
  goalLine(): SpokenKey | null;
  /** The goals (?debug): the card up, the goal picked, ✕ until the next point. */
  readonly goals: { open: boolean; goal: Goal<THREE.Vector3> | null; declined: boolean };
}

/** What the world gives that the game does not hold: where its secrets not found yet are (BuiltWorld.glimmer). */
export interface ExploreWorld {
  glimmer(): readonly THREE.Vector3[];
  /** The world's characters where they stand (BuiltWorld.npcs): the sparkles lead to a resident with an ask. */
  npcs?(): readonly { def: { id: string }; pos: THREE.Vector3 }[];
  /** Where the way back to the Great Tree is (its arch's spot, `*to_tree`); null - the world has none. */
  treeWay?(): THREE.Vector3 | null;
}

const installed = new WeakMap<Game, ExploreLead>();
/** The key's part in the world, once installed (src/main.ts); the loop updates it (src/game/loop.ts). */
export const exploreLeadOf = (g: Game): ExploreLead | undefined => installed.get(g);

export function installExploreLead(g: Game, world: ExploreWorld): ExploreLead {
  let since = EVERY, now: Explored | null = null, of: string | null = null;
  const meta = () => knownWorlds().find((w) => w.id === g.worldId && w.shelf !== undefined) ?? null;
  const count = () => {
    const w = meta();
    now = w ? exploreOf(g.save, w) : null; of = g.worldId;
    // the row under the counters: the half marked while it wakes an arch (not with the free pass)
    setExploreRow(exploreRowShows(now, g.ws.final === true) ? now : null, !!w && gatesArch(w) && g.save.freeArches !== true);   // hidden until the first point is got
  };
  // the arch after this world dozes on its points: the final played, the free pass off, an arch after it
  const dozing = () => {
    const w = meta();
    return !!w && !!now && g.ws.final && g.save.freeArches !== true && gatesArch(w) && !halfExplored(now);
  };
  // marked told only when it really starts: the guard (./offers.ts) may hold it, a line the planner turns away is asked again
  const say = (key: (typeof EXPLORE_WORDS)[keyof typeof EXPLORE_WORDS]) => g.speech.later(key, 6000, { life: Infinity, offer: 'word', then: (said) => { if (said) { g.ws.flags[key] = true; g.persist(); } } });
  const near = new THREE.Vector3();
  // ---- the two goals (EXPLORE_GOALS) ----
  const goals: ExploreLead['goals'] = { open: false, goal: null, declined: false };
  let gotAt = 0, declinedAt = -1, wait = 0, actionsAt = '';
  /** What there is to go to in the world played now. */
  const places = (): GoalPlaces<THREE.Vector3> => {
    const out = g.collect.unfound(), w = meta(), total = mysteryTotalOf(g.ws);
    return {
      secrets: world.glimmer(),
      finds: (g.collect.items ?? []).filter((i) => !i.taken && out.includes(i.pos)).map((i) => ({ kind: i.kind, pos: i.pos })),
      setKinds: w?.collect ? setKindsOf(w.collect) : [],
      mysteries: g.mystery.unsolved(),
      starStep: (STAR_STEPS as readonly number[]).includes(total + 1),
    };
  };
  const stillThere = (p: THREE.Vector3) => { const at = places(); return at.secrets.includes(p) || at.finds.some((f) => f.pos === p) || at.mysteries.includes(p); };
  const goalStep = (dt: number, calm: boolean) => {
    if (!now) return;
    if (goals.goal) {
      if (stillThere(goals.goal.pos)) return;
      // got: the arch nearer if it brought a point (the half says its own word, `explore_half`)
      const grew = now.got > gotAt;
      goals.goal = null; wait = NEXT_OFFER;
      if (grew && !halfExplored(now)) void g.speech.line('explore_closer', 'hint', 6000);
      return;
    }
    if (goals.open || (wait -= dt) > 0) return;
    // a calm moment, the place of the cards free (a trade or the dare is not covered)
    if (!calm || cardsBusy() || cardsHeld() || actionShown() || !offers.may('card')) return;
    if (goals.declined && now.got <= declinedAt) return;
    const two = twoGoals(g.hero.root.position, places());
    if (!two.length) return;
    goals.open = true; goals.declined = false; actionsAt = actionsNow(); offers.took('card');
    void g.speech.line('explore_where', 'hint', 6000);
    void chooseGoal(two.map((x) => x.kind)).then((i) => {
      goals.open = false;
      if (i === -2) { wait = NEXT_OFFER; return; }   // withdrawn: offered again once the screen is calm
      if (i < 0) { goals.declined = true; declinedAt = now?.got ?? 0; return; }
      goals.goal = two[i]; gotAt = now?.got ?? 0;
      void g.speech.line(goalKey(two[i].kind), 'hint', 6000);
    });
  };
  const api: ExploreLead = {
    update(dt, canMove) {
      if (of !== g.worldId || (since += dt) >= EVERY) { since = 0; count(); }
      goalNow.key = api.goalLine();
      // the card of the goals only on a screen that is the heroine's: a book, a shop, a task or a scene opened over it
      // (or the arch woken) takes it away with nothing picked - it comes again at the next calm moment
      // another card due here (Imbir's sign by his house, PLAY-46) goes first: the goals give way and wait
      if (goals.open && (!calmScreen(g, canMove) || !dozing() || actionsNow() !== actionsAt || cardsHeld())) withdrawGoal();
      const w = meta();
      if (!w || !now || !canMove || g.busy || !g.started() || speaking()) return;
      const f = g.ws.flags;
      // a hint remembered: the potion its resident wanted can be brewed now
      const a = askOf(g.worldId);
      // the reminder is marked told only when it really starts (the guard may hold it: ./offers.ts)
      if (a && remindDue(g.save, g.ws, a)) {
        g.speech.later(`remember_${a.who}` as SpokenKey, 6000, { life: Infinity, offer: 'word', then: (said) => { if (said) { remindNow(g.save, g.ws, a); g.persist(); } } });
        return;
      }
      if (fullyExplored(now)) { if (f[EXPLORE_WORDS.full] !== true) say(EXPLORE_WORDS.full); return; }
      if (g.save.freeArches === true || !gatesArch(w) || !g.ws.final) return;
      if (!halfExplored(now)) {
        if (f[EXPLORE_WORDS.more] !== true) say(EXPLORE_WORDS.more);
        else if (EXPLORE_GOALS.on) goalStep(dt, calmScreen(g, canMove));
      }
      // the half reached after the word that asked for it (reached before the final, the arch just wakes)
      else if (f[EXPLORE_WORDS.more] === true && f[EXPLORE_WORDS.half] !== true) say(EXPLORE_WORDS.half);
    },
    leading() {
      // after the cat's reminder, to the resident until it has asked (./potion-ask.ts)
      const a = askOf(g.worldId), f = g.ws.flags;
      if (a && f[`potion_told_${a.who}`] === true && f[`potion_asked_${a.who}`] !== true && askStage(g.save, a) === 'ask') {
        const n = world.npcs?.().find((x) => x.def.id === a.who);
        if (n) return near.copy(n.pos);
      }
      // the wings short of their potion (./wings-lead.ts): a find of the recipe, the way to the Tree, or
      // the potion got - back to the resident with the wings
      const o = wingsNow.offer;
      const w = o && wingsLead(g.save, g.worldId, o, {
        hero: g.hero.root.position, finds: places().finds, tree: world.treeWay?.() ?? null,
        resident: world.npcs?.().find((x) => x.def.id === o.who)?.pos ?? null,
      });
      if (w) return near.copy(w);
      if (!dozing()) return null;
      if (goals.goal) return near.copy(goals.goal.pos);
      const hp = g.hero.root.position;
      let best: THREE.Vector3 | null = null, d = Infinity;
      for (const list of [world.glimmer(), g.collect.unfound(), g.mystery.unsolved()]) {
        for (const p of list) { const k = Math.hypot(p.x - hp.x, p.z - hp.z); if (k < d) { d = k; best = p; } }
      }
      return best ? near.copy(best) : null;
    },
    explored: () => { if (of !== g.worldId) count(); return now; },
    goalLine: () => (goals.goal && dozing() ? goalKey(goals.goal.kind) : null),
    goals,
  };
  installed.set(g, api);
  return api;
}
