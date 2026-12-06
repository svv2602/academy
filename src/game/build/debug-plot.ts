/**
 * A plot of «Моя галявина» in the fairies' valley, for testing only (PLAY-64, PLAY-68; the lead's word of 2026-12-06):
 * until the place of its own (WORLD-29, the place's part) stands, the building, the beds and the walkthrough's block `build`
 * play here. Only with `?debug&build-plot` - not a line of it, nor a button, on the game's own way (the test holds it).
 *
 * It writes the very fields of the agreement (`worlds.<PLOT_PLACE>.build`, `.beds`), so the block and the code of
 * moving a game check the real format; the place changes one call. The plot's group is the world's: made on entering the
 * fairies, dropped with them (the lesson of the probe: a top object added later outside `shared()` goes with the world).
 *
 * What the place will do and this stands in for: a 🔨 button by the plot (the place's spot), a bed planted at once with
 * the next of the four plants (the place's seeds), 🌞 - the next day (the place grows a step on the first visit of a day).
 */
import * as THREE from 'three';
import { worldState, type Save } from '../../core/save';
import { cardsBusy } from '../../ui/choice-card';
import { mat } from '../../core/style';
import type { Game } from '../context';
import type { Stage as SceneStage } from '../stage';
import { dayKey } from '../playtime';
import { circlesOf } from './collide';
import { isBed, loadBuild, pieces, type Grid } from './grid';
import { openBuild, building } from './mode';
import { PLAIN_KINDS, WALL_KINDS } from './pieces';
import { PLANTS, type Plant, type Stage } from './plants';
import { createBuildView, type BuildView } from './render';
import { roofsOf } from './roof';

/** The place whose fields the plot writes (the id of the place's world): one constant. */
export const PLOT_PLACE = 'glade';
/** The world the testing plot stands in. */
export const PLOT_WORLD = 'fairy';
export const PLOT_SIZE = { w: 8, d: 8, h: 3 };
/** The kinds of the bar: the plain ones of the first version, the walls in their three colours. */
export const PLOT_KINDS = [...new Set([...PLAIN_KINDS.slice(0, 1), ...WALL_KINDS, ...PLAIN_KINDS.slice(2), 'bed'])];
/** A bed as the place keeps it (the agreement of 2026-12-06). */
export interface BedState { plant: Plant; steps: number; day: string }

type Host = Pick<Game, 'scene' | 'save' | 'hero' | 'groundY' | 'persist' | 'onWorld' | 'busy'> & { world: { id: string }; ground: Game['ground'] };
/** The stage of a scene of the world now (main.ts: `createStage(g, …)`; context.ts is not imported here). */
type StageOf = () => SceneStage;

/** Whether the testing plot is asked for: `?debug&build-plot` (the game's debug flag and the plot's own). */
export const plotAsked = (debug: boolean, params: URLSearchParams) => debug && params.has('build-plot');

export interface DebugPlot {
  readonly view: () => BuildView | null;
  readonly origin: () => { x: number; y: number; z: number } | null;
  grid(): Grid;
  beds(): Record<string, BedState>;
  open(): Promise<unknown>;
  nextDay(): void;
}

export function installDebugPlot(g: Host, stageOf: StageOf): DebugPlot {
  const ws = () => worldState(g.save as Save, PLOT_PLACE) as unknown as Record<string, unknown>;
  const beds = () => ((ws().beds ??= {}) as Record<string, BedState>);
  let view: BuildView | null = null, origin: { x: number; y: number; z: number } | null = null, yaw = 0, grid: Grid = loadBuild(ws(), PLOT_SIZE).grid ?? loadBuild({}, PLOT_SIZE).grid!;
  let circles: { x: number; z: number; r: number }[] = [], plantNext = 0;

  const redraw = () => {
    if (!view) return;
    view.update(grid);
    view.plants(Object.entries(beds()).map(([k, b]) => { const [x, z] = k.split(',').map(Number); return { x, z, plant: b.plant, stage: Math.min(2, b.steps) as Stage }; }));
    circles = origin ? circlesOf(grid, origin, yaw) : [];
  };
  // an open place near the spawn: every cell's middle free of the world's obstacles, the ground within 0.4 m; the plot
  // stands at its highest point on a turf pad (the valley has no flat 8 x 8 anywhere: a scan of 2026-12-06 found the
  // least rise 0.31 m, which buried the beds of the low side) - the place of its own will be flat
  const findPlace = () => {
    // (-6, 30): clear lawn - a ray down over each of its 64 cells meets nothing of the valley (scanned 2026-12-06); the
    // rest only if a later valley puts something there
    for (const [cx, cz] of [[-6, 30], [24, 30], [30, 12], [-24, 18], [10, 22]]) {
      let lo = Infinity, hi = -Infinity, free = true;
      for (let x = -4; x <= 4 && free; x++) for (let z = -4; z <= 4; z++) {
        const p = { x: cx + x, z: cz + z }, q = { ...p };
        g.ground.resolve(q, 0.3);
        if (Math.hypot(q.x - p.x, q.z - p.z) > 0.01) { free = false; break; }
        const y = g.groundY(p.x, p.z); lo = Math.min(lo, y); hi = Math.max(hi, y);
      }
      if (free && hi - lo < 0.4) return { x: cx, y: hi, z: cz, rise: hi - lo };
    }
    return { x: -6, y: g.groundY(-6, 30), z: 30, rise: 0 };
  };
  const enter = () => {
    if (g.world.id !== PLOT_WORLD) return;
    const at = findPlace(); yaw = 0;
    origin = { x: at.x, y: at.y, z: at.z };
    view = createBuildView(PLOT_SIZE);
    view.group.position.set(origin.x, origin.y, origin.z);
    // the pad: its top the plot's ground, its foot under the lowest point; one draw call, the world's moss
    const padH = at.rise + 0.2, pad = new THREE.Mesh(new THREE.BoxGeometry(PLOT_SIZE.w + 0.4, padH, PLOT_SIZE.d + 0.4), mat.moss());
    pad.position.y = -padH / 2 + 0.001; pad.receiveShadow = true; pad.name = 'build-plot-pad';
    view.group.add(pad);
    g.scene.add(view.group);
    // the walls keep her out: the world's ground resolves its own obstacles, then the plot's circles
    const ground = g.ground, own = ground.resolve.bind(ground), ownSupport = ground.support?.bind(ground);
    // she stands on the pad: its top anywhere over it (she steps up its low edge, at most 0.4 m)
    const halfW = PLOT_SIZE.w / 2 + 0.2, halfD = PLOT_SIZE.d / 2 + 0.2;
    ground.support = (x, z, feet) => {
      const o = origin;
      if (o && Math.abs(x - o.x) <= halfW && Math.abs(z - o.z) <= halfD && feet > o.y - 0.45) return o.y;
      return ownSupport ? ownSupport(x, z, feet) : null;
    };
    ground.resolve = (p, r) => {
      own(p, r);
      for (const c of circles) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-6) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; } }
    };
    redraw();
  };
  g.onWorld((now) => {
    if (now === 'leave') { (view?.group.getObjectByName('build-plot-pad') as THREE.Mesh | undefined)?.geometry.dispose(); view?.dispose(); view = null; origin = null; circles = []; }
    else queueMicrotask(enter);
  });
  // installed after the first world was entered: that world's plot now
  queueMicrotask(enter);

  // ---- the buttons of the testing plot: 🔨 by the plot, 🌞 the next day, 🔲 the whole screen; the ⚙ of ?debug hidden ----
  const ui = document.createElement('div'); ui.id = 'buildPlotUi';
  const button = (label: string, on: (e: PointerEvent) => void, up = false) => {
    const b = document.createElement('button'); b.textContent = label;
    b.addEventListener(up ? 'pointerup' : 'pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); on(e); });
    if (up) b.addEventListener('pointerdown', (e) => e.stopPropagation());
    return b;
  };
  const build = button('🔨', () => { void open(); });
  const sun = button('🌞', () => nextDay());
  const full = button('🔲', () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }, true);
  ui.append(full, sun, build);
  document.body.append(ui);
  const hide = document.createElement('style');
  hide.textContent = '#tuneBtn, #tune { display: none !important; }';
  document.head.append(hide);
  // the 🔨 near the plot only, and never over the building; the roof hidden while she is inside a house
  const near = () => !!origin && Math.hypot(g.hero.root.position.x - origin.x, g.hero.root.position.z - origin.z) < 9;
  const watch = () => {
    // away while she builds, while a scene holds her and under a card of a choice (the cat's goals, a trade)
    ui.style.display = building || g.busy || cardsBusy() ? 'none' : '';
    build.style.display = near() ? '' : 'none';
    if (view && origin && !building) {
      const p = g.hero.root.position, cx = Math.floor(p.x - origin.x + PLOT_SIZE.w / 2), cz = Math.floor(p.z - origin.z + PLOT_SIZE.d / 2);
      view.inside(roofsOf(grid).some((r) => cx >= r.x0 && cx <= r.x1 && cz >= r.z0 && cz <= r.z1));
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);

  async function open() {
    if (!view || !origin || building) return null;
    const end = await openBuild(g as unknown as Game, {
      ws: ws(), size: PLOT_SIZE, view, origin, yaw, stage: stageOf(), kinds: () => PLOT_KINDS,
      onPlaced: (kind) => {
        grid = building?.grid ?? grid;
        // a new bed is planted at once with the next plant (the place's seeds stand in here)
        for (const { x, z, piece } of pieces(grid)) if (isBed(piece.kind) && !beds()[`${x},${z}`]) beds()[`${x},${z}`] = { plant: PLANTS[plantNext++ % PLANTS.length], steps: 0, day: dayKey(new Date()) };
        g.persist(); redraw();
      },
      onErased: (x, z, kind) => { if (isBed(kind)) { delete beds()[`${x},${z}`]; g.persist(); } grid = building?.grid ?? grid; redraw(); },
    });
    grid = loadBuild(ws(), PLOT_SIZE).grid ?? grid;
    redraw();
    return end;
  }
  /** The next day as the place will grow it: a step more on each bed (ripe stays ripe). */
  function nextDay() {
    for (const b of Object.values(beds())) { b.steps = Math.min(2, b.steps + 1); b.day = dayKey(new Date()); }
    g.persist(); redraw();
  }

  return { view: () => view, origin: () => origin, grid: () => grid, beds, open, nextDay };
}

/**
 * The walkthrough's levers of the testing plot (`window.__game.build`, ?debug only): open the building, and while it is
 * open put, erase, turn, read the cells on the screen, close; the next day of the beds; the plot as it stands.
 */
export function plotLevers(plot: DebugPlot) {
  return {
    open: () => { void plot.open(); return true; },
    close: () => { building?.close(); },
    get isOpen() { return !!building; },
    put: (x: number, z: number, kind: string, rot = 0) => building?.put(x, z, kind, rot) ?? false,
    erase: (x: number, z: number) => building?.erase(x, z) ?? false,
    turn: (q: number) => building?.turn(q),
    cells: () => building?.cells() ?? [],
    nextDay: () => plot.nextDay(),
    state: () => ({
      origin: plot.origin(), inScene: !!plot.view()?.group.parent, counts: plot.view()?.counts() ?? null,
      cols: plot.grid().cols.map((c) => c.map((p) => p.kind)), beds: JSON.parse(JSON.stringify(plot.beds())),
    }),
  };
}

/** Where a cell's middle stands in the world (for the walkthrough): the plot's middle, one metre a cell. */
export const cellAt = (origin: { x: number; y: number; z: number }, x: number, z: number) =>
  new THREE.Vector3(origin.x + x - PLOT_SIZE.w / 2 + 0.5, origin.y, origin.z + z - PLOT_SIZE.d / 2 + 0.5);
