import * as THREE from 'three';
import { createStage, type Game } from '../../game/context';
import { circlesOf } from '../../game/build/collide';
import { emptyGrid, isBed, loadBuild, pieces, put, storeBuild, topAt, type Grid } from '../../game/build/grid';
import { building, openBuild } from '../../game/build/mode';
import type { Plant, Stage } from '../../game/build/plants';
import { sfx } from '../../core/audio';
import { createBuildView } from '../../game/build/render';
import { roofsOf } from '../../game/build/roof';
import { edgeCounts, edgePieces, emptyEdges, loadEdges, storeEdges, type Edges } from '../../game/build/edges';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { cropsOf, firstsOf, pick, ripe } from './harvest';
import { PLOT } from './layout';
import { PLANTS } from '../../game/build/plants';
import { GIFTS, giveSeed, partsOf, seedsOf, takeSeed } from '../../game/gifts';
import { DOMINO_SHAPES, PEN_SHAPES, RARE_SHAPES } from '../../game/build/pieces';
import { YARD_SHAPES } from '../../game/build/yard';
import { SEASON_OF, SEASON_SHAPES, isSeasonShape, requestOf } from '../../game/build/season-gifts';
import { RESERVE_SHAPES } from '../../game/build/reserve-gifts';
import { perform } from '../../game/hero-acts';
import { giftIcon, giftText } from '../../game/gift-card';
import { chooseOne } from '../../ui/choice-card';
import { t, tf, type Key } from '../../ui/strings';
import { tallOf } from '../../game/build/roof';
import { note } from '../../core/audio';
import { chainFrom, createRun, dominoes, heads, markChain, noteOf, type DominoRun } from '../../game/build/domino';
import { BUILD_REACH, PLOT_KINDS, PLOT_SIZE, QUICK_FLAG, QUICK_STEP_S, growBeds, quickFirst, seedKinds, type BedState } from './plot-rules';

export { BUILD_REACH, PLOT_KINDS, PLOT_SIZE, growBeds, type BedState } from './plot-rules';

/** The card of the seeds she holds (several kinds): one button a kind, its plant's picture and how many (src/ui/choice-card.ts). */
export const SEED_CARD = { id: 'seedCard', who: '🌱', cls: 'seed-card', closeId: 'seedNo' } as const;

/**
 * Every beautiful piece a world gives (src/game/gifts.ts GIFTS), in the order of the worlds, then the rare ones of a run of
 * days at the magic board (src/game/homework.ts): all of them counted in `save.parts`.
 */
const GIFT_KINDS: readonly string[] = [...new Set([...Object.values(GIFTS).flat(), ...RARE_SHAPES, ...PEN_SHAPES, ...YARD_SHAPES, ...SEASON_SHAPES, ...DOMINO_SHAPES, ...RESERVE_SHAPES])];

/**
 * The plot of «Моя галявина» (WORLD-29; the building PLAY-64 and the beds PLAY-68 are src/game/build/): 8×8 cells of a
 * metre on the flat meadow, three pieces high. What she builds is `worlds.glade.build`, her beds `worlds.glade.beds`
 * (the agreement of 2026-12-06). The action button «Будувати» near it opens the building; the walls keep her out as the
 * world's obstacles do; the roof over a house hides while she is inside it.
 *
 * The beds: a new one is planted at once with the next of the four plants (the seeds come later as the cat's card), and
 * each grows a step on her first visit of a new day (ripe stays ripe); one taken away is dropped. A bed is put empty and
 * planted by the action button «Посадити» at it with a seed from her hands (PLAY-65, src/game/gifts.ts): the card «одна
 * з трьох» gives seeds, the first comes with her first bed (a carrot - the rabbit's, first of the customer's list). The
 * beautiful pieces she was given are on the bar's pages of gifts (🎁), each with how many are left to put (given less those
 * standing): none left - it stays there, dim, and puts nothing. A ripe one is picked by
 * the action button «Зібрати» at it (./harvest.ts): the crop to the store, the bed stays on the plot empty and waits for a
 * new seed (PLAY-68; the customer's word of 2026-12-09 «ок, делаем сразу все пункты по максимуму»). «Посадити» with one
 * kind of seed in her hands plants it; with several she picks one on a card of their pictures (SEED_CARD). Her very first
 * carrot grows ripe in the same visit after her watering (./plot-rules.ts quickFirst), the rest by the days.
 */
/** m: the button «Зібрати» shows with her this near a ripe bed's middle (the nearest one of them is picked). */
export const PICK_REACH = 1.4;
/** m: the button «Штовхнути» shows with her this near the first domino of a chain (the nearest of them is picked). */
export const PUSH_REACH = 1.6;
/** m: a gate opens with her this near its cell's middle; rad its leaf turns; s it takes. */
export const GATE_NEAR = 1.3, GATE_OPEN = 1.45, GATE_S = 0.4;
export interface GladePlot {
  readonly spot: Spot;
  /** «Зібрати» at the nearest ripe bed: after the build spot in the frame's list, so it wins where both reach. */
  readonly pickSpot: Spot;
  /** «Посадити» at the nearest empty bed while she holds a seed. */
  readonly plantSpot: Spot;
  /** «Штовхнути» at the nearest first domino of a chain (../../game/build/domino.ts), while none falls. */
  readonly pushSpot: Spot;
  /** The head of a chain within reach of «Штовхнути»: its cell, its chain's length, the plot's dominoes; null - none, or one falls. */
  dominoNear(): { x: number; z: number; length: number; total: number } | null;
  /** «Штовхнути» by her at that head: the chain falls and she reaches for it; false - nothing to push. */
  shove(x: number, z: number): boolean;
  /** The point `up` m above each domino of the chain falling now that has begun to fall, in order; none once they stand up. */
  counted(up: number): THREE.Vector3[];
  /** The walkthrough's levers of the dominoes (`__game.domino`, ?debug only). */
  readonly domino: {
    push(x: number, z: number): boolean;
    state(): { stones: number; heads: string[]; running: null | { chain: string[]; phase: string; time: number; started: number[]; angles: Record<string, number> }; best: number; runs: number };
  };
  /** Its walls as round obstacles (the world's ground resolves them after its own). */
  readonly circles: readonly { x: number; z: number; r: number }[];
  /** Each frame: the roof over the house she stands in hides; the gates swing open as she comes near, shut as she goes. */
  update(dt?: number): void;
  /** The gates (the walkthrough's, ?debug): how far each is open, and those she may pass. */
  gates(): { swing: Record<string, number>; open: string[] };
  /** The walkthrough's levers (`__game.build`, ?debug only). */
  readonly levers: ReturnType<typeof leversOf>;
  /** The harvest's levers (`__game.harvest`, ?debug only): pick the bed at a cell, the store, the first days. */
  readonly harvest: {
    pick(x: number, z: number): { plant: Plant; first: boolean } | null; crops(): Record<string, number>; first(): Record<string, string>;
    /** Plant the empty bed at a cell with a seed she holds; the seeds in her hands; one more seed (?debug: the block's); how many of a piece are left. */
    plant(x: number, z: number): Plant | null; seeds(): Record<string, number>; seed(plant: Plant): void; free(kind: string): number;
  };
  /**
   * The cat plants up to `n` empty beds with `plant`, seeds of his own (hers are not taken): a sprout of today on each,
   * nearest the plot's front first. How many he planted (the tasks of her plot, src/game/glade-plot.ts).
   */
  catPlant(n: number, plant: Plant): number;
  /** The beds of the plot: how many stand, how many are planted. */
  beds(): { all: number; planted: number };
  /** How many of a kind stand on this plot, in its cells and on its edges (the other plot's `elsewhere`). */
  standing(kind: string): number;
  /** What stands on this plot now, while she builds too, and its middle (read only: Вушко's asks, ./vushko.ts). */
  stands(): { grid: Grid; edges: Edges; at: { x: number; z: number } };
  /** The tables standing on the plot: the middle of each one's top, in the world (the kitchen, ./kitchen.ts). */
  tables(): THREE.Vector3[];
  /** The wardrobes standing on the plot (src/worlds/glade/closet.ts): the middles of their cells. */
  closets(): THREE.Vector3[];
  /** The first carrot growing quickly now: its cell and the step shown (null - none); the walkthrough's (?debug). */
  quick(): { key: string; shown: number } | null;
  /**
   * The walkthrough's plot (`__game.garden.set`, ?debug only): the plot cleared, `beds` beds in the row at its front,
   * the first `planted` of them with a carrot of today. Written to the save; drawn now.
   */
  setBeds(beds: number, planted: number): void;
}

/**
 * What the place does with a crop picked (its guests come with a first one, ./guests.ts); with the plot drawn anew
 * (`onGrid`: its flowerbeds grow by the days, ./flowerbeds.ts); with the walkthrough's next day (`onNextDay`).
 */
export interface PlotHooks {
  onPick?(plant: Plant, first: boolean): void;
  onGrid?(grid: Grid): void;
  onNextDay?(): void;
  /** A piece put while building: its kind, and whether a roof stands now (the cat's words, ./words.ts). */
  onPlaced?(kind: string, roofs: boolean): void;
  /** The beds as they grew (on entering, and the walkthrough's next day): the most steps any bed has. */
  onGrown?(most: number): void;
  /** Her first carrot grown ripe before her eyes (./plot-rules.ts quickFirst). */
  onQuickRipe?(): void;
  /** A chain of dominoes came down: how many fell, whether it was a new record, whether no domino of the plot stands now. */
  onChain?(n: number, record: boolean, all: boolean): void;
}

/**
 * Where a plot keeps what is built on it and stands: `field` - the object holding its `build`, `edges` and `beds` (the
 * place's state for the first plot, `worlds.glade.north` for the second, ./layout.ts PLOT_NORTH); `at` - its middle.
 * What is the place's whatever the plot - the flags of the first seed and the quick first carrot, the crops and their
 * first days - stays in the place's state (`g.ws`).
 */
export interface PlotWhere {
  field: Record<string, unknown>; at: { x: number; z: number };
  /** How many of a kind stand on the place's other plots: a beautiful piece given is put once, on whichever plot. */
  elsewhere?(kind: string): number;
}

export function createPlot(g: Game, scope: WorldScope, hooks: PlotHooks = {}, where?: PlotWhere): GladePlot {
  /** The place's state: its flags, crops and first days. */
  const ws = g.ws as unknown as Record<string, unknown>;
  /** This plot's own: its building, the walls on its edges, its beds. */
  const field = where?.field ?? ws;
  const beds = () => ((field.beds ??= {}) as Record<string, BedState>);
  const origin = { x: where?.at.x ?? PLOT.x, y: 0, z: where?.at.z ?? PLOT.z }, yaw = 0;
  const stage = createStage(g, () => {});
  let grid: Grid = loadBuild(field, PLOT_SIZE).grid ?? loadBuild({}, PLOT_SIZE).grid!;
  // the walls on the cells' edges (../../game/build/edges.ts; the customer 2026-12-09 «по стенам - первый вариант»), a
  // field of their own beside the building; one of a later version is not read - drawn as none, not written
  const readEdgesOf = (): Edges => loadEdges(field, PLOT_SIZE).edges ?? emptyEdges(PLOT_SIZE.w, PLOT_SIZE.d, PLOT_SIZE.h);
  let edges: Edges = readEdgesOf();
  const circles: { x: number; z: number; r: number }[] = [];
  // the gates of a yard (`gates` below): how far each is open (rad), and those open enough to pass
  const swing: Record<string, number> = {}, openGates = new Set<string>();

  const view = createBuildView(PLOT_SIZE);
  view.group.position.set(origin.x, origin.y, origin.z);
  g.scene.add(view.group);
  scope.own(() => { view.group.removeFromParent(); view.dispose(); });

  // her first carrot growing before her eyes (./plot-rules.ts quickFirst): ripe in the save at once, its steps shown here
  let quick: { key: string; t: number; shown: 0 | 1 | 2 } | null = null;
  const redraw = () => {
    view.update(grid, edges);
    view.plants(Object.entries(beds()).map(([k, b]) => { const [x, z] = k.split(',').map(Number); return { x, z, plant: b.plant, stage: (quick?.key === k ? quick.shown : Math.min(2, b.steps)) as Stage }; }));
    circles.length = 0;
    circles.push(...circlesOf(grid, origin, yaw, openGates, edges));
    hooks.onGrid?.(grid);
  };
  // her first visit of a new day: each bed a step on
  if (growBeds(beds(), dayKey(new Date()))) g.persist();
  redraw();
  const grown = () => hooks.onGrown?.(Math.max(-1, ...Object.values(beds()).map((b) => b.steps)));
  grown();

  let mine = false;                                  // the building open now is this plot's
  async function open() {
    if (building) return null;
    mine = true;
    const end = await openBuild(g, {
      ws: field, size: PLOT_SIZE, view, origin, yaw, stage, kinds: () => PLOT_KINDS,
      // the beautiful pieces she was given, every one ever given (never hidden: none left to put - dim, with its 0),
      // in the order of the worlds; one is put while some are left, its number on its button
      // and the gifts of the seasons (WORLD-31): once one of a season is hers, every gift of that season shows - those not
      // given yet dim, without a number, a finger on one telling the request it is for
      gifts: () => {
        const given = GIFT_KINDS.filter((k) => (partsOf(g.save)[k] ?? 0) > 0);
        const seasons = new Set(given.filter(isSeasonShape).map((k) => SEASON_OF[k]));
        return GIFT_KINDS.filter((k) => given.includes(k) || (isSeasonShape(k) && seasons.has(SEASON_OF[k])));
      },
      unearned: (k) => isSeasonShape(k) && (partsOf(g.save)[k] ?? 0) === 0,
      hint: (k) => { const r = requestOf(k)?.replace(':', '_'); return r ? tf('build_gift_hint', { st: t(`year_st_${r}` as Key) }) : ''; },
      canPut: (k) => !GIFT_KINDS.includes(k) || free(k) > 0,
      count: (k) => (GIFT_KINDS.includes(k) ? free(k) : null),
      onPlaced: (kind) => {
        grid = building?.grid ?? grid; edges = building?.edges ?? edges;
        hooks.onPlaced?.(kind, roofsOf(grid, edges).length > 0);
        // the first seed comes with her first bed (once in the game)
        if (isBed(kind) && !ws.flags) ws.flags = {};
        const flags = ws.flags as Record<string, boolean>;
        if (isBed(kind) && !flags.first_seed) { giveSeed(g.save, PLANTS[0]); flags.first_seed = true; }
        g.persist(); redraw();
      },
      onErased: (x, z, kind) => { if (isBed(kind)) { delete beds()[`${x},${z}`]; g.persist(); } grid = building?.grid ?? grid; edges = building?.edges ?? edges; redraw(); },
    });
    mine = false;
    grid = loadBuild(field, PLOT_SIZE).grid ?? grid;
    edges = readEdgesOf();
    redraw();
    return end;
  }
  /** The next day, for the walkthrough: a step more on each bed (ripe stays ripe). */
  function nextDay() {
    for (const b of Object.values(beds())) { b.steps = Math.min(2, b.steps + 1); b.day = dayKey(new Date()); }
    hooks.onNextDay?.();
    g.persist(); redraw(); grown();
  }

  /** How many of a kind stand on this plot: in its cells and on its edges. */
  const standing = (kind: string) => pieces(grid).filter((p) => p.piece.kind === kind).length + (edgeCounts(edges)[kind] ?? 0);
  /** How many of a beautiful piece she may still put: given (save.parts) less those standing - on this plot and the place's others. */
  function free(kind: string) {
    return (partsOf(g.save)[kind] ?? 0) - standing(kind) - (where?.elsewhere?.(kind) ?? 0);
  }
  /** The kinds of seed she holds (the order of PLANTS). */
  const kindsHeld = () => seedKinds(seedsOf(g.save), PLANTS);
  const seedHeld = () => kindsHeld()[0] ?? null;
  /** Plants the empty bed at (x, z) with a seed of `plant` (by default the first she holds); null - no empty bed there or no seed. */
  function plantBed(x: number, z: number, plant: Plant | null = seedHeld()) {
    const top = topAt(grid, x, z), key = `${x},${z}`;
    if (!top || !isBed(top.kind) || beds()[key] || !plant || !takeSeed(g.save, plant)) return null;
    // her very first carrot: ripe in the save at once (she may leave), grown before her eyes step by step
    const fast = quickFirst(ws, plant);
    beds()[key] = { plant, steps: fast ? 2 : 0, day: dayKey(new Date()) };
    if (fast) { ((ws.flags ??= {}) as Record<string, boolean>)[QUICK_FLAG] = true; quick = { key, t: 0, shown: 0 }; }
    g.persist(); redraw();
    g.sparks.burst(cellMid(x, z).setY(0.3), '#c9ee7c', 12, 1.4);
    sfx('pop');
    return plant;
  }
  const plantAt = new THREE.Vector3();
  let plantCell: { x: number; z: number } | null = null;
  const plantSpot: Spot = {
    pos: plantAt, r: PICK_REACH, label: 'glade_plant',
    // the nearest empty bed to her while she holds a seed: the spot moves to it here
    on: () => {
      plantCell = null;
      if (building || choosing || !seedHeld()) return false;
      const p = g.hero.root.position;
      let best = PICK_REACH;
      for (const { x, z, piece } of pieces(grid)) {
        if (!isBed(piece.kind) || beds()[`${x},${z}`]) continue;
        const m = cellMid(x, z), d = Math.hypot(m.x - p.x, m.z - p.z);
        if (d < best) { best = d; plantCell = { x, z }; plantAt.copy(m); }
      }
      return !!plantCell;
    },
    run: () => {
      if (!plantCell) return;
      const cell = plantCell, m = cellMid(cell.x, cell.z), kinds = kindsHeld();
      if (kinds.length <= 1) { plantBed(cell.x, cell.z); perform(['Plant', 'Water'], m); return; }
      // several kinds: she picks one by its picture; the controls wait meanwhile
      choosing = true; stage.take();
      const seeds = seedsOf(g.save);
      void chooseOne(SEED_CARD, kinds.map((p) => ({ id: `seed_${p}`, icon: giftIcon({ seed: p }), text: `×${seeds[p] ?? 0}`, data: { plant: p, name: giftText({ seed: p }) } })))
        .then((i) => {
          choosing = false; stage.release();
          if (i < 0 || !plantBed(cell.x, cell.z, kinds[i])) return;
          perform(['Plant', 'Water'], m);
        });
    },
  };
  let choosing = false;

  /** The middle of a cell in the world. */
  /** The middles of the cells where a piece of `kind` stands, at the top of its column up to it. */
  const tops = (kind: string) => pieces(grid).filter((p) => p.piece.kind === kind).map(({ x, z }) => {
    const col = grid.cols[z * grid.w + x], at = col.findIndex((q) => q.kind === kind);
    return cellMid(x, z).setY(origin.y + col.slice(0, at + 1).reduce((h, q) => h + tallOf(q.kind), 0));
  });
  const cellMid = (x: number, z: number) => new THREE.Vector3(origin.x + x - PLOT_SIZE.w / 2 + 0.5, origin.y, origin.z + z - PLOT_SIZE.d / 2 + 0.5);
  /** Picks the ripe bed at (x, z): its crop to the store, the bed left empty; null - nothing ripe there. */
  function pickBed(x: number, z: number) {
    const got = pick(ws, beds(), x, z, dayKey(new Date()));
    if (!got) return null;
    // the bed stays on the plot, empty: it waits for a new seed
    g.persist(); redraw();
    g.sparks.burst(cellMid(x, z).setY(0.4), '#fff2a8', 18, 2);
    sfx('chime');
    hooks.onPick?.(got.plant, got.first);
    return got;
  }
  const pickAt = new THREE.Vector3();
  let pickCell: { x: number; z: number } | null = null;
  const pickSpot: Spot = {
    pos: pickAt, r: PICK_REACH, label: 'glade_pick',
    // the nearest ripe bed to her: the spot moves to it here, as the frame weighs the button before its update
    on: () => {
      pickCell = null;
      if (building) return false;
      const p = g.hero.root.position;
      let best = PICK_REACH;
      for (const [k, b] of Object.entries(beds())) {
        if (!ripe(b) || quick?.key === k) continue;
        const [x, z] = k.split(',').map(Number), m = cellMid(x, z), d = Math.hypot(m.x - p.x, m.z - p.z);
        if (d < best) { best = d; pickCell = { x, z }; pickAt.copy(m); }
      }
      return !!pickCell;
    },
    run: () => { if (pickCell) { const m = cellMid(pickCell.x, pickCell.z); pickBed(pickCell.x, pickCell.z); perform(['Harvest'], m); } },
  };

  /** The empty beds, nearest the plot's front (its high z, the side she comes from) first. */
  const emptyCells = () => pieces(grid).filter(({ x, z, piece }) => isBed(piece.kind) && !beds()[`${x},${z}`])
    .map(({ x, z }) => ({ x, z })).sort((a, b) => b.z - a.z || a.x - b.x);
  function catPlant(n: number, plant: Plant) {
    const cells = emptyCells().slice(0, Math.max(0, Math.floor(n))), today = dayKey(new Date());
    for (const { x, z } of cells) {
      beds()[`${x},${z}`] = { plant, steps: 0, day: today };
      g.sparks.burst(cellMid(x, z).setY(0.3), '#c9ee7c', 12, 1.4);
    }
    if (cells.length) { g.persist(); redraw(); sfx('pop'); }
    return cells.length;
  }
  function setBeds(n: number, planted: number) {
    grid = emptyGrid(PLOT_SIZE.w, PLOT_SIZE.d, PLOT_SIZE.h);
    // the plot cleared: the walls on its edges too (written only if there were any)
    if (edgePieces(edges).length) { edges = emptyEdges(PLOT_SIZE.w, PLOT_SIZE.d, PLOT_SIZE.h); storeEdges(field, edges); }
    for (const k of Object.keys(beds())) delete beds()[k];
    const today = dayKey(new Date());
    for (let i = 0; i < n; i++) {
      const x = i % PLOT_SIZE.w, z = PLOT_SIZE.d - 1 - Math.floor(i / PLOT_SIZE.w);
      put(grid, x, z, 'bed');
      if (i < planted) beds()[`${x},${z}`] = { plant: 'carrot', steps: 0, day: today };
    }
    storeBuild(field, grid);
    g.persist(); redraw();
  }

  /**
   * The gates of a yard (the lead's plan (3), 2026-12-07): she comes within GATE_NEAR of one - its leaf swings open in
   * GATE_S and lets her through; she goes off - it swings shut. Nothing is kept.
   */
  function gates(dt: number) {
    const h = g.hero.root.position;
    let moved = false, passChanged = false;
    for (const { x, z, piece } of pieces(grid)) {
      if (piece.kind.split('_')[0] !== 'gate') continue;
      const key = `${x},${z}`, m = cellMid(x, z), near = Math.hypot(m.x - h.x, m.z - h.z) < GATE_NEAR;
      const a = swing[key] ?? 0, to = near ? GATE_OPEN : 0;
      if (a === to) continue;
      const next = to > a ? Math.min(to, a + (GATE_OPEN / GATE_S) * dt) : Math.max(to, a - (GATE_OPEN / GATE_S) * dt);
      swing[key] = next; moved = true;
      const pass = next > GATE_OPEN * 0.5;
      if (pass !== openGates.has(key)) { if (pass) openGates.add(key); else openGates.delete(key); passChanged = true; }
      if (a === 0 || next === 0) sfx('pop');
    }
    if (moved) view.swing(swing);
    if (passChanged) { circles.length = 0; circles.push(...circlesOf(grid, origin, yaw, openGates, edges)); }
  }

  /**
   * «Ланцюжок доміно» (../../game/build/domino.ts): «Штовхнути» at the first domino of a chain nearest her; the chain falls,
   * a note a domino, a chime as the last comes to rest; they stand up again a while after. One chain at a time.
   */
  let run: DominoRun | null = null, runs = 0;
  const pushAt = new THREE.Vector3();
  let pushCell: { x: number; z: number } | null = null;
  function push(x: number, z: number) {
    if (run || building) return false;
    const chain = chainFrom(grid, x, z);
    if (!chain.length) return false;
    run = createRun(chain); runs++;
    return true;
  }
  /** The head of a chain nearest her within PUSH_REACH, null - none (or she builds, or a chain falls). */
  function nearHead() {
    if (building || run) return null;
    const p = g.hero.root.position;
    let best = PUSH_REACH, near: { x: number; z: number } | null = null;
    for (const h of heads(grid)) {
      const m = cellMid(h.x, h.z), d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d < best) { best = d; near = { x: h.x, z: h.z }; }
    }
    return near;
  }
  const shove = (x: number, z: number) => {
    const done = push(x, z);
    if (done) perform(['Interact', 'PickUp'], cellMid(x, z));
    return done;
  };
  const pushSpot: Spot = {
    pos: pushAt, r: PUSH_REACH, label: 'glade_push',
    // the nearest head of a chain to her: the spot moves to it here, as the frame weighs the button before its update
    on: () => {
      pushCell = nearHead();
      if (pushCell) pushAt.copy(cellMid(pushCell.x, pushCell.z));
      return !!pushCell;
    },
    run: () => { if (pushCell) shove(pushCell.x, pushCell.z); },
  };
  function fall(dt: number) {
    if (!run) return;
    const { fell, ended } = run.step(dt);
    for (const i of fell) note(noteOf(i));
    view.tilt(run.angles());
    if (ended) {
      const n = run.chain.length, last = run.chain[n - 1];
      sfx('chime');
      g.sparks.burst(cellMid(last.x, last.z).setY(0.3), '#fff2a8', 18, 2);
      const record = markChain(ws, n);
      g.persist();
      hooks.onChain?.(n, record, n === dominoes(grid).length);
    }
    if (run.phase === 'over') { run = null; view.tilt({}); }
  }

  const middle = new THREE.Vector3(origin.x, origin.y, origin.z);
  const plot = {
    spot: { pos: middle, r: BUILD_REACH, label: 'glade_build', on: () => !building && !run, run: () => { void open(); } } satisfies Spot,
    pickSpot,
    plantSpot,
    pushSpot,
    dominoNear: () => {
      const h = nearHead();
      return h && { ...h, length: chainFrom(grid, h.x, h.z).length, total: dominoes(grid).length };
    },
    shove,
    counted: (up: number) => (run && run.phase !== 'rising' ? run.chain.slice(0, run.started.length).map((c) => cellMid(c.x, c.z).setY(origin.y + up)) : []),
    circles,
    update(dt = 1 / 60) {
      if (building) return;
      gates(dt);
      fall(dt);
      if (quick) {
        quick.t += dt;
        const shown = Math.min(2, Math.floor(quick.t / QUICK_STEP_S)) as 0 | 1 | 2;
        if (shown !== quick.shown) {
          quick.shown = shown;
          const [x, z] = quick.key.split(',').map(Number);
          g.sparks.burst(cellMid(x, z).setY(0.4), shown === 2 ? '#fff2a8' : '#c9ee7c', 16, 1.6);
          sfx(shown === 2 ? 'chime' : 'pop');
          if (shown === 2) { quick = null; hooks.onQuickRipe?.(); }
          redraw();
        }
      }
      const p = g.hero.root.position, cx = Math.floor(p.x - origin.x + PLOT_SIZE.w / 2), cz = Math.floor(p.z - origin.z + PLOT_SIZE.d / 2);
      view.inside(roofsOf(grid, edges).some((r) => cx >= r.x0 && cx <= r.x1 && cz >= r.z0 && cz <= r.z1));
    },
    gates: () => ({ swing: { ...swing }, open: [...openGates] }),
    levers: leversOf({ open, nextDay, origin, view, grid: () => grid, edges: () => edges, beds }),
    harvest: {
      pick: (x: number, z: number) => pickBed(x, z),
      crops: () => ({ ...cropsOf(ws) }) as Record<string, number>,
      first: () => ({ ...firstsOf(ws) }) as Record<string, string>,
      plant: (x: number, z: number) => plantBed(x, z),
      seeds: () => ({ ...seedsOf(g.save) }) as Record<string, number>,
      seed: (plant: Plant) => { giveSeed(g.save, plant); g.persist(); },
      free: (kind: string) => free(kind),
    },
    catPlant,
    standing,
    stands: () => ({ grid: (mine && building?.grid) || grid, edges: (mine && building?.edges) || edges, at: origin }),
    beds: () => ({ all: pieces(grid).filter((p) => isBed(p.piece.kind)).length, planted: Object.keys(beds()).length }),
    tables: () => tops('table'),
    closets: () => tops('closet'),
    quick: () => (quick ? { key: quick.key, shown: quick.shown } : null),
    setBeds,
    domino: {
      push,
      state: () => ({
        stones: dominoes(grid).length, heads: heads(grid).map((h) => `${h.x},${h.z}`),
        running: run ? { chain: run.chain.map((c) => `${c.x},${c.z}`), phase: run.phase, time: run.time, started: [...run.started], angles: run.angles() } : null,
        best: (ws.chain as { best?: number } | undefined)?.best ?? 0, runs,
      }),
    },
  };
  return plot;
}

/**
 * The walkthrough's levers of the plot (`window.__game.build`, ?debug only; the names the testing plot of the fairies'
 * valley had, so the walkthrough's block plays here as it did there): open the building, and while it is open put, erase, turn, read the cells on the
 * screen, close; the next day of the beds; the plot as it stands.
 */
function leversOf(p: { open(): Promise<unknown>; nextDay(): void; origin: { x: number; y: number; z: number }; view: ReturnType<typeof createBuildView>; grid(): Grid; edges(): Edges; beds(): Record<string, BedState> }) {
  return {
    open: () => { void p.open(); return true; },
    close: () => { building?.close(); },
    get isOpen() { return !!building; },
    put: (x: number, z: number, kind: string, rot = 0) => building?.put(x, z, kind, rot) ?? false,
    erase: (x: number, z: number) => building?.erase(x, z) ?? false,
    /** A wall, a window or a door on an edge, and taking one away (../../game/build/edges.ts), while the building is open. */
    putEdge: (axis: 'x' | 'z', i: number, j: number, kind: string, rot = 0) => building?.putEdge(axis, i, j, kind, rot) ?? false,
    eraseEdge: (axis: 'x' | 'z', i: number, j: number) => building?.eraseEdge(axis, i, j) ?? false,
    turn: (q: number) => building?.turn(q),
    cells: () => building?.cells() ?? [],
    nextDay: () => p.nextDay(),
    /** How many plain kinds the bar has (its pages of the plain ones, the walkthrough's count). */
    plainKinds: PLOT_KINDS.length,
    state: () => ({
      origin: { ...p.origin }, inScene: !!p.view.group.parent, counts: p.view.counts(),
      cols: p.grid().cols.map((c) => c.map((q) => q.kind)),
      edges: edgePieces(p.edges()).map(({ axis, i, j, f, piece }) => ({ axis, i, j, f, kind: piece.kind })), beds: JSON.parse(JSON.stringify(p.beds())) as Record<string, BedState>,
    }),
  };
}
