/**
 * The signpost at a fork (Season 2, step 3, LEARN-40, docs/18-season-2-step3.md): a post with two or three boards in
 * Ukrainian - "До ставка", "До грибів" - each leading to a place of the world 15-25 m off; the place she is to go to is
 * shown by its picture. Near the post a card repeats the boards in the order the camera sees them (the 3D letters are
 * small on a phone). Then she walks by herself as for Pip's command (./en-go.ts): she has come to the right place - solved;
 * she stands EN_GO_DWELL s at a wrong one - a mistake, nothing taken away (R26). The skill is `read`, by its level:
 * 3 - two boards, each with its picture; 4 - three boards, words only; 5 - three, the wrong ones like the right one.
 *
 * This file is the rule of it - the places a world names for reading (`WorldDef.readPlaces`), the boards a post gets,
 * when she has come and when she stands at a wrong place, the guard of a world's list - and the show that plays it:
 * it draws nothing and holds nobody; ../signpost-world.ts draws the post and the card, feeds `update` every frame and
 * asks `goal` where the sparkles lead. The hint's three rungs: 1 - the boards of the card light one after the other;
 * 2 - `h2_note`, the word of the goal lit; 3 - `h3_show`, the sparkles to the right place.
 */
import type { Rng } from '../../core/rng';
import { shuffle } from '../../core/util';
import type { SpokenKey } from '../../ui/strings';
import type { WorldScope } from '../scope';
import type { TaskHooks, TaskResult } from '../taskviews/panel';
import { EN_GO_DWELL, EN_GO_FAR, EN_GO_NEAR, EN_GO_REACH, EN_GO_REACH_MAX, EN_GO_STILL } from './en-go';
import { taskCore, type WorldTaskState } from './core';

/**
 * The kinds of place a board or a scroll of the day can name: a closed list - the scrolls' panel (PLAY-42, levels 1-2)
 * keeps a picture for each. A new kind is added here, with its picture there.
 */
export const READ_KINDS = ['pond', 'house', 'flowers', 'mushroom', 'stream', 'glade', 'bridge', 'tree', 'stone', 'well', 'shell', 'cake', 'cloud', 'mill', 'tower', 'pier'] as const;
export type ReadKind = (typeof READ_KINDS)[number];

/** The two forms a place is named in, each in Ukrainian and Russian: where something is, and where a way leads. */
export interface ReadForms { readonly uk: string; readonly ru: string }

/**
 * A place of a world for reading: `id` - its own in the world (a scroll of the day is chosen by it), `kind` - what it
 * is (its picture), `near` - "біля ставка" / "у пруда", `to` - "до ставка" / "к пруду" (a board says it with a capital).
 * `r`: how near she has come to it, for a thing she cannot stand in the middle of; absent - EN_GO_REACH.
 * `go`: a way rather than a spot (the sky's: the beginning of the bridge to an island) - a scroll of the day sends her
 * to it ("Іди до млинів!") and never asks her to search by it.
 */
export interface ReadPlace {
  readonly id: string; readonly x: number; readonly z: number; readonly kind: ReadKind;
  readonly near: ReadForms; readonly to: ReadForms; readonly r?: number; readonly go?: true;
}

/** Near the post this close, m, the card of its boards is shown. */
export const SIGN_CARD_NEAR = 4;
/** The boards of a post by the level of `read`: how many, with their pictures, the wrong ones like the right one. */
export const SIGN_BY_LEVEL: Readonly<Record<3 | 4 | 5, { boards: number; pictures: boolean; like: boolean }>> = {
  3: { boards: 2, pictures: true, like: false },
  4: { boards: 3, pictures: false, like: false },
  5: { boards: 3, pictures: false, like: true },
};
export const signLevel = (level: number): 3 | 4 | 5 => (level >= 5 ? 5 : level <= 3 ? 3 : 4);

type At = { readonly x: number; readonly z: number };
const dist = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z);
const reachOf = (p: Pick<ReadPlace, 'r'>) => p.r ?? EN_GO_REACH;

/** A board's text: the `to` form with a capital ("До ставка"). */
export const boardText = (p: ReadPlace, lang: 'uk' | 'ru' = 'uk') => {
  const t = p.to[lang];
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** The word a place is named by, without its preposition: "ставка" of "до ставка". */
const noun = (t: string) => t.split(' ').slice(1).join(' ');
/**
 * Two places are alike to read (level 5): their names begin with the same two letters ("струмка" / "ставка"), or one
 * name is in the other ("гриба" / "великого гриба").
 */
export function alike(a: ReadPlace, b: ReadPlace): boolean {
  const x = noun(a.to.uk).toLowerCase(), y = noun(b.to.uk).toLowerCase();
  if (!x || !y || x === y) return false;
  return x.slice(0, 2) === y.slice(0, 2) || x.split(' ').some((w) => w.length > 3 && y.split(' ').includes(w));
}

/** How far `p` lies from the ring EN_GO_NEAR..EN_GO_FAR around `from`, m: 0 - in it. */
const offRing = (p: At, from: At) => { const d = dist(p, from); return d < EN_GO_NEAR ? EN_GO_NEAR - d : d > EN_GO_FAR ? d - EN_GO_FAR : 0; };

/** The places a post at `from` can lead to: those in the ring of EN_GO_NEAR..EN_GO_FAR m. */
export const inSignRing = (places: readonly ReadPlace[], from: At) => places.filter((p) => offRing(p, from) === 0);

/**
 * The place a post at `from` is about, when nobody named one (the walkthrough, a request): one of those in the ring, by
 * `rng` - always one draw when there is any (ARCH-08); null - the world has none there, no post is set.
 */
export function pickSignTarget(places: readonly ReadPlace[], from: At, rng: Rng): ReadPlace | null {
  const ring = inSignRing(places, from);
  return ring.length ? ring[Math.floor(rng() * ring.length)] : null;
}

/**
 * The boards of a post at `from` leading to `target` at `level`: the target and the wrong ones, in an order of `rng`.
 * The wrong ones: other places with another name, nearest to the ring first (a scroll's post may stand anywhere); at
 * level 5 those alike the target first. Fewer places than boards - as many as there are (at least the target).
 */
export function signBoards(places: readonly ReadPlace[], target: ReadPlace, from: At, level: number, rng: Rng): ReadPlace[] {
  const spec = SIGN_BY_LEVEL[signLevel(level)];
  const others = places.filter((p) => p.id !== target.id && p.to.uk !== target.to.uk);
  const rank = (p: ReadPlace) => (spec.like && alike(p, target) ? 0 : 1000) + offRing(p, from) + rng() * 0.5;
  const ranked = others.map((p) => [rank(p), p] as const).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  // one board per name: two places of one name would be one board twice
  const wrong: ReadPlace[] = [];
  for (const p of ranked) if (wrong.length < spec.boards - 1 && !wrong.some((w) => w.to.uk === p.to.uk)) wrong.push(p);
  return shuffle([target, ...wrong], rng);
}

/** Where she is against the places, for a post leading to `target`: at it, at another place of reading, or at none. */
export function signPlaceAt(places: readonly ReadPlace[], target: ReadPlace, at: At): { right: boolean; wrong: ReadPlace | null } {
  if (dist(target, at) <= reachOf(target)) return { right: true, wrong: null };
  const near = places.filter((p) => dist(p, at) <= reachOf(p)).sort((a, b) => dist(a, at) - dist(b, at));
  return { right: false, wrong: near[0] ?? null };
}

export type SignEvent = { is: 'none' } | { is: 'come' } | { is: 'wrong'; place: ReadPlace };

/**
 * Follows her walk to `target`: coming is at once; a wrong place needs her to stand at it EN_GO_DWELL s without moving
 * on more than EN_GO_STILL m, and is told once - again only after she has left it and stood at one again (as en_go).
 */
export function signWalker(places: readonly ReadPlace[], target: ReadPlace) {
  let stood: { place: ReadPlace; at: At; since: number } | null = null;
  let told: ReadPlace | null = null;
  return {
    step(at: At, time: number): SignEvent {
      const { right, wrong } = signPlaceAt(places, target, at);
      if (right) return { is: 'come' };
      if (!wrong) { stood = null; told = null; return { is: 'none' }; }
      if (!stood || stood.place !== wrong || dist(stood.at, at) > EN_GO_STILL) stood = { place: wrong, at: { x: at.x, z: at.z }, since: time };
      if (told === wrong || time - stood.since < EN_GO_DWELL) return { is: 'none' };
      told = wrong;
      return { is: 'wrong', place: wrong };
    },
    rest(): void { stood = null; },
  };
}

/** Forms that do not begin as they must: "біля …" / "у … | возле …", "до …" / "к … | ко …". */
const FORMS: Readonly<Record<'near' | 'to', Readonly<Record<'uk' | 'ru', RegExp>>>> = {
  near: { uk: /^біля \S/, ru: /^(у|возле) \S/ },
  to: { uk: /^до \S/, ru: /^(к|ко) \S/ },
};

/**
 * What is wrong with a world's places of reading, `busy` being the residents and the things of the world with a tap of
 * their own. Empty: nothing. Every place has an id of its own, a kind of the list, both forms in both languages as they
 * must begin, a name of its own (two boards of one name could not be told apart), no resident at it (R10) and no other
 * place so near that she would stand at both. That it lies on ground she can walk to is the world's own test.
 */
export function readPlacesProblems(places: readonly ReadPlace[], busy: readonly At[] = []): string[] {
  const out: string[] = [], name = (p: ReadPlace) => `the place ${p.id} at (${p.x}, ${p.z})`;
  if (!places.length) out.push('no places of reading');
  places.forEach((a, i) => {
    if (!/^[a-z][a-z0-9_]*$/.test(a.id)) out.push(`${name(a)}: its id is not a word of small latin letters`);
    if (!(READ_KINDS as readonly string[]).includes(a.kind)) out.push(`${name(a)} is of no kind of READ_KINDS: ${a.kind}`);
    for (const form of ['near', 'to'] as const) for (const lang of ['uk', 'ru'] as const) {
      const t = a[form]?.[lang] ?? '';
      if (!FORMS[form][lang].test(t)) out.push(`${name(a)}: its ${form}.${lang} "${t}" does not begin as it must`);
    }
    const clear = reachOf(a) + 2, at = busy.find((b) => dist(a, b) < clear);
    if (at) out.push(`${name(a)} stands nearer than ${clear} m to a resident or a thing of the world at (${at.x}, ${at.z})`);
    if (!(reachOf(a) > 0 && reachOf(a) <= EN_GO_REACH_MAX)) out.push(`${name(a)} is come to from ${reachOf(a)} m: not within 0-${EN_GO_REACH_MAX} m`);
    places.slice(i + 1).forEach((b) => {
      if (a.id === b.id) out.push(`the id ${a.id} is given twice`);
      if (a.to.uk === b.to.uk || a.to.ru === b.to.ru) out.push(`${name(a)} and ${name(b)} have one name`);
      const apart = reachOf(a) + reachOf(b) + 1;
      if (dist(a, b) < apart) out.push(`${name(a)} and ${name(b)} stand nearer than ${apart} m: at both at once`);
    });
  });
  return out;
}

/**
 * What is wrong with a post standing at `from` for good (the sky's map of the islands, WORLD-27): the world's places
 * are right (`readPlacesProblems`), and there are places for its boards at the top level - three of other names in
 * the ring, the post itself clear of them.
 */
export function signpostProblems(places: readonly ReadPlace[], from: At, busy: readonly At[] = []): string[] {
  const out = readPlacesProblems(places, busy);
  const ring = inSignRing(places, from), names = new Set(ring.map((p) => p.to.uk));
  if (names.size < SIGN_BY_LEVEL[5].boards) out.push(`a post at (${from.x}, ${from.z}) has ${names.size} places of other names in ${EN_GO_NEAR}-${EN_GO_FAR} m, not ${SIGN_BY_LEVEL[5].boards}`);
  return out;
}

/** The cat's lines of the task: its question, the rungs of its hint. */
export const SIGN_LINES = { ask: 'q_signpost', note: 'h2_note', glow: 'h3_show' } as const satisfies Record<string, SpokenKey>;

export interface SignpostOptions {
  /** The world's places of reading (`WorldDef.readPlaces`), the one to go to, where the post stands, the level of `read`. */
  readonly places: readonly ReadPlace[]; readonly target: ReadPlace; readonly from: At; readonly level: number;
  /** The game's randomness: the wrong boards and their order. */
  readonly rng: Rng;
}

export interface SignpostShow {
  readonly kind: 'signpost';
  /** Settles once she has come (solved) or the task is taken back (closed). */
  readonly done: Promise<TaskResult>;
  readonly target: ReadPlace;
  /** The boards in their order on the post (and on the card), with or without their pictures. */
  readonly boards: readonly ReadPlace[];
  readonly pictures: boolean;
  /** A frame: where she is, the world's time (s), whether she walks by herself (else nothing is counted). */
  update(at: At, time: number, canMove: boolean): void;
  /** Where the sparkles lead: nowhere until the last rung, then to the right place. */
  goal(): ReadPlace | null;
  /** The rung of the hint on screen now (0 - none): the card lights its boards (1) or the word of the goal (2). */
  rung(): number;
  close(): void;
  /** For the walkthrough: she comes to the right place; she stands at a wrong one (false - the post has none). */
  solve(): void;
  wrong(): boolean;
  state(): WorldTaskState;
}

/** A post leading to `o.target`: the question is said by the caller (SIGN_LINES.ask); the rungs say their own lines. */
export function signpost(scope: WorldScope, hooks: Pick<TaskHooks, 'wrong' | 'hint'>, o: SignpostOptions): SignpostShow {
  const boards = signBoards(o.places, o.target, o.from, o.level, o.rng);
  const walk = signWalker(o.places, o.target);
  const core = taskCore(scope, hooks, {
    // 1: the boards light one after the other, nothing said; 2: "read once more, slowly", the goal's word lit; 3: the sparkles
    key: (round) => (round === 1 ? null : round === 2 ? SIGN_LINES.note : SIGN_LINES.glow),
    show: () => {},
  }, () => {});
  return {
    kind: 'signpost', done: core.done, target: o.target, boards, pictures: SIGN_BY_LEVEL[signLevel(o.level)].pictures,
    update(at, time, canMove) {
      if (!canMove) { walk.rest(); return; }
      const ev = walk.step(at, time);
      if (ev.is === 'come') core.solve();
      else if (ev.is === 'wrong') void core.mistake();
    },
    goal: () => (core.alive && core.rung >= 3 ? o.target : null),
    rung: () => (core.alive ? core.rung : 0),
    close: () => core.close(),
    solve: () => core.solve(),
    wrong: () => { if (!core.alive || boards.length < 2) return false; void core.mistake(); return true; },
    state: () => ({ kind: 'signpost', phase: core.phase, wrongs: core.wrongs, moves: 0, rung: core.rung, progress: [] }),
  };
}
