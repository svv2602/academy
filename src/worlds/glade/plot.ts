import * as THREE from 'three';
import { createStage, type Game } from '../../game/context';
import { circlesOf } from '../../game/build/collide';
import { erase, isBed, loadBuild, pieces, storeBuild, topAt, type Grid } from '../../game/build/grid';
import { building, openBuild } from '../../game/build/mode';
import type { Plant, Stage } from '../../game/build/plants';
import { sfx } from '../../core/audio';
import { createBuildView } from '../../game/build/render';
import { roofsOf } from '../../game/build/roof';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { cropsOf, firstsOf, pick, ripe } from './harvest';
import { PLOT } from './layout';
import { BUILD_REACH, PLOT_KINDS, PLOT_SIZE, growBeds, nextPlant, type BedState } from './plot-rules';

export { BUILD_REACH, PLOT_KINDS, PLOT_SIZE, growBeds, nextPlant, type BedState } from './plot-rules';

/**
 * The plot of «Моя галявина» (WORLD-29; the building PLAY-64 and the beds PLAY-68 are src/game/build/): 8×8 cells of a
 * metre on the flat meadow, three pieces high. What she builds is `worlds.glade.build`, her beds `worlds.glade.beds`
 * (the agreement of 2026-12-06). The action button «Будувати» near it opens the building; the walls keep her out as the
 * world's obstacles do; the roof over a house hides while she is inside it.
 *
 * The beds: a new one is planted at once with the next of the four plants (the seeds come later as the cat's card), and
 * each grows a step on her first visit of a new day (ripe stays ripe); one taken away is dropped. A ripe one is picked by
 * the action button «Зібрати» at it (./harvest.ts): the crop to the store, the bed taken off the plot.
 */
/** m: the button «Зібрати» shows with her this near a ripe bed's middle (the nearest one of them is picked). */
export const PICK_REACH = 1.4;
export interface GladePlot {
  readonly spot: Spot;
  /** «Зібрати» at the nearest ripe bed: after the build spot in the frame's list, so it wins where both reach. */
  readonly pickSpot: Spot;
  /** Its walls as round obstacles (the world's ground resolves them after its own). */
  readonly circles: readonly { x: number; z: number; r: number }[];
  /** Each frame: the roof over the house she stands in hides. */
  update(): void;
  /** The walkthrough's levers (`__game.build`, ?debug only). */
  readonly levers: ReturnType<typeof leversOf>;
  /** The harvest's levers (`__game.harvest`, ?debug only): pick the bed at a cell, the store, the first days. */
  readonly harvest: { pick(x: number, z: number): { plant: Plant; first: boolean } | null; crops(): Record<string, number>; first(): Record<string, string> };
}

/**
 * What the place does with a crop picked (its guests come with a first one, ./guests.ts); with the plot drawn anew
 * (`onGrid`: its flowerbeds grow by the days, ./flowerbeds.ts); with the walkthrough's next day (`onNextDay`).
 */
export interface PlotHooks { onPick?(plant: Plant, first: boolean): void; onGrid?(grid: Grid): void; onNextDay?(): void }

export function createPlot(g: Game, scope: WorldScope, hooks: PlotHooks = {}): GladePlot {
  const ws = g.ws as unknown as Record<string, unknown>;
  const beds = () => ((ws.beds ??= {}) as Record<string, BedState>);
  const origin = { x: PLOT.x, y: 0, z: PLOT.z }, yaw = 0;
  const stage = createStage(g, () => {});
  let grid: Grid = loadBuild(ws, PLOT_SIZE).grid ?? loadBuild({}, PLOT_SIZE).grid!;
  const circles: { x: number; z: number; r: number }[] = [];

  const view = createBuildView(PLOT_SIZE);
  view.group.position.set(origin.x, origin.y, origin.z);
  g.scene.add(view.group);
  scope.own(() => { view.group.removeFromParent(); view.dispose(); });

  const redraw = () => {
    view.update(grid);
    view.plants(Object.entries(beds()).map(([k, b]) => { const [x, z] = k.split(',').map(Number); return { x, z, plant: b.plant, stage: Math.min(2, b.steps) as Stage }; }));
    circles.length = 0;
    circles.push(...circlesOf(grid, origin, yaw));
    hooks.onGrid?.(grid);
  };
  // her first visit of a new day: each bed a step on
  if (growBeds(beds(), dayKey(new Date()))) g.persist();
  redraw();

  async function open() {
    if (building) return null;
    const end = await openBuild(g, {
      ws, size: PLOT_SIZE, view, origin, yaw, stage, kinds: () => PLOT_KINDS,
      onPlaced: () => {
        grid = building?.grid ?? grid;
        for (const { x, z, piece } of pieces(grid)) {
          if (!isBed(piece.kind) || beds()[`${x},${z}`]) continue;
          beds()[`${x},${z}`] = { plant: nextPlant(beds()), steps: 0, day: dayKey(new Date()) };
        }
        g.persist(); redraw();
      },
      onErased: (x, z, kind) => { if (isBed(kind)) { delete beds()[`${x},${z}`]; g.persist(); } grid = building?.grid ?? grid; redraw(); },
    });
    grid = loadBuild(ws, PLOT_SIZE).grid ?? grid;
    redraw();
    return end;
  }
  /** The next day, for the walkthrough: a step more on each bed (ripe stays ripe). */
  function nextDay() {
    for (const b of Object.values(beds())) { b.steps = Math.min(2, b.steps + 1); b.day = dayKey(new Date()); }
    hooks.onNextDay?.();
    g.persist(); redraw();
  }

  /** The middle of a cell in the world. */
  const cellMid = (x: number, z: number) => new THREE.Vector3(origin.x + x - PLOT_SIZE.w / 2 + 0.5, origin.y, origin.z + z - PLOT_SIZE.d / 2 + 0.5);
  /** Picks the ripe bed at (x, z): its crop to the store, its piece off the plot; null - nothing ripe there. */
  function pickBed(x: number, z: number) {
    const got = pick(ws, beds(), x, z, dayKey(new Date()));
    if (!got) return null;
    const top = topAt(grid, x, z);
    if (top && isBed(top.kind)) { erase(grid, x, z); storeBuild(ws, grid); }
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
        if (!ripe(b)) continue;
        const [x, z] = k.split(',').map(Number), m = cellMid(x, z), d = Math.hypot(m.x - p.x, m.z - p.z);
        if (d < best) { best = d; pickCell = { x, z }; pickAt.copy(m); }
      }
      return !!pickCell;
    },
    run: () => { if (pickCell) pickBed(pickCell.x, pickCell.z); },
  };

  const middle = new THREE.Vector3(origin.x, origin.y, origin.z);
  const plot = {
    spot: { pos: middle, r: BUILD_REACH, label: 'glade_build', on: () => !building, run: () => { void open(); } } satisfies Spot,
    pickSpot,
    circles,
    update() {
      if (building) return;
      const p = g.hero.root.position, cx = Math.floor(p.x - origin.x + PLOT_SIZE.w / 2), cz = Math.floor(p.z - origin.z + PLOT_SIZE.d / 2);
      view.inside(roofsOf(grid).some((r) => cx >= r.x0 && cx <= r.x1 && cz >= r.z0 && cz <= r.z1));
    },
    levers: leversOf({ open, nextDay, origin, view, grid: () => grid, beds }),
    harvest: {
      pick: (x: number, z: number) => pickBed(x, z),
      crops: () => ({ ...cropsOf(ws) }) as Record<string, number>,
      first: () => ({ ...firstsOf(ws) }) as Record<string, string>,
    },
  };
  return plot;
}

/**
 * The walkthrough's levers of the plot (`window.__game.build`, ?debug only; the names the testing plot of the fairies'
 * valley had, so the walkthrough's block plays here as it did there): open the building, and while it is open put, erase, turn, read the cells on the
 * screen, close; the next day of the beds; the plot as it stands.
 */
function leversOf(p: { open(): Promise<unknown>; nextDay(): void; origin: { x: number; y: number; z: number }; view: ReturnType<typeof createBuildView>; grid(): Grid; beds(): Record<string, BedState> }) {
  return {
    open: () => { void p.open(); return true; },
    close: () => { building?.close(); },
    get isOpen() { return !!building; },
    put: (x: number, z: number, kind: string, rot = 0) => building?.put(x, z, kind, rot) ?? false,
    erase: (x: number, z: number) => building?.erase(x, z) ?? false,
    turn: (q: number) => building?.turn(q),
    cells: () => building?.cells() ?? [],
    nextDay: () => p.nextDay(),
    state: () => ({
      origin: { ...p.origin }, inScene: !!p.view.group.parent, counts: p.view.counts(),
      cols: p.grid().cols.map((c) => c.map((q) => q.kind)), beds: JSON.parse(JSON.stringify(p.beds())) as Record<string, BedState>,
    }),
  };
}
