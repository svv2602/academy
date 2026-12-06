/**
 * The building of «Моя галявина» (PLAY-64): a scene - she stands at the edge of the plot, the camera looks down at it as
 * at a table, two buttons turn the view a quarter (to reach behind a wall), a bar of pieces at the bottom with the
 * eraser, ✓ ends it (emoji, no new sign in the game's font). A tap on a cell puts the chosen piece on top of its column (three high), the eraser takes the top
 * one away: no choice of a floor. Every change is stored at once (`g.persist`), as the stars are.
 *
 * The place (WORLD-29) calls `openBuild` from its spot «🔨 Будувати»: its plot's view (./render.ts `createBuildView`,
 * made by the place as it builds itself - the mode adds nothing to the scene), where the plot stands, the kinds she has.
 * A field of a later version in the save: the building does not open (nothing written over it).
 *
 * The frame's numbers (`FRAME`) are the probe's on the S22 (season3-plan parts/B-build.md, 2026-12-06).
 */
import * as THREE from 'three';
import type { Game } from '../context';
import { playScene, type Stage } from '../stage';
import { counts, erase, heightAt, loadBuild, put, storeBuild, type Grid } from './grid';
import { roofsOf, tallOf } from './roof';
import type { BuildView } from './render';

/** The camera of the building: its lens (deg; 0 - the game's own), how steeply it looks down (rad), the room of the bar (px). */
export const FRAME = { lens: 30, slant: 1.1, bar: 64 };
/** px from a cell's top within which a tap is that cell's. */
export const REACH_PX = 60;
/** The icon of each kind on the bar (a kind not here shows its first letters). */
export const ICON: Record<string, string> = {
  floor: '🟫', bed: '🌱', wall: '🧱', wall_rose: '🌸', wall_sky: '🩵', wall_window: '🪟', door: '🚪', fence: '🪵', path: '🪨', flowerbed: '🌷', lamp: '🏮',
  bench: '🪑', pethouse: '🛖',
};

export interface BuildOptions {
  /** The world's state (`g.ws`): the field `build` is read and written there. */
  readonly ws: Record<string, unknown>;
  /** The plot's size (the place's one number: w = d). */
  readonly size: { w: number; d: number; h: number };
  readonly view: BuildView;
  /** The place's stage (`createStage(g, …)` of the world, as every scene of a world takes): the building holds her through it. */
  readonly stage: Stage;
  /** Where the plot's middle stands and how it is turned. */
  readonly origin: { x: number; y: number; z: number };
  readonly yaw: number;
  /** The kinds she has now (the plain ones always, the rewards of the place). */
  kinds(): readonly string[];
  /** Where she stands as the building ends (the place's gate); by default the plot's near edge. */
  readonly exit?: { x: number; z: number };
  /** After each piece put: its kind and how many of it stand now (the cat's words, the rewards). */
  onPlaced?(kind: string, count: number): void;
  /** After the eraser took a piece away (a bed: the place drops what grows there). */
  onErased?(x: number, z: number, kind: string): void;
}
export interface BuildEnd { placed: Record<string, number>; roof: boolean }

/** The building open now (one at a time), for the walkthrough's levers. */
export interface BuildHandle {
  readonly grid: Grid;
  put(x: number, z: number, kind: string, rot?: number): boolean;
  erase(x: number, z: number): boolean;
  turn(q: number): void;
  /** Every cell's top in screen px (x, y) and its smaller side in px, as the camera stands now. */
  cells(): { x: number; z: number; sx: number; sy: number; px: number }[];
  close(): void;
}
export let building: BuildHandle | null = null;

export async function openBuild(g: Game, o: BuildOptions): Promise<BuildEnd | null> {
  const read = loadBuild(o.ws, o.size);
  if (read.state === 'newer' || building) return null;
  const grid = read.grid;
  const { camera } = g, canvas = g.renderer.domElement;
  let chosen = o.kinds()[0] ?? 'wall', quarter = 0, done: () => void = () => {};
  const fov0 = camera.fov;
  const local = (x: number, z: number) => new THREE.Vector3(x - grid.w / 2 + 0.5, 0, z - grid.d / 2 + 0.5);
  const toWorld = (p: THREE.Vector3) => p.applyAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw).add(new THREE.Vector3(o.origin.x, o.origin.y, o.origin.z));
  const topY = (x: number, z: number) => grid.cols[x + z * grid.w].reduce((y, p) => y + tallOf(p.kind), 0);
  const project = (p: THREE.Vector3) => { const s = p.clone().project(camera); return s.z > 1 ? null : { x: ((s.x + 1) / 2) * innerWidth, y: ((1 - s.y) / 2) * innerHeight }; };

  const frame = () => {
    if (FRAME.lens) { camera.fov = FRAME.lens; camera.updateProjectionMatrix(); }
    const v = (camera.fov * Math.PI) / 360, hz = Math.atan(Math.tan(v) * camera.aspect), half = grid.w / 2;
    const room = (innerHeight - FRAME.bar) / innerHeight;
    const dist = Math.max(half / Math.tan(hz), (half * Math.sin(FRAME.slant)) / (Math.tan(v) * room)) * 1.08;
    const target = new THREE.Vector3(o.origin.x, o.origin.y + 0.5, o.origin.z);
    g.camTask = { target, yaw: o.yaw + Math.PI + (quarter * Math.PI) / 2, pitch: FRAME.slant, dist, catAt: g.cat.root.position.clone() };
  };
  const changed = (kind?: string) => {
    storeBuild(o.ws, grid);
    g.persist();
    o.view.update(grid);
    if (kind) o.onPlaced?.(kind, counts(grid)[kind] ?? 0);
  };

  // ---- the bar of pieces, the turn, the end ----
  const bar = document.createElement('div'); bar.id = 'buildBar';
  const side = document.createElement('div'); side.id = 'buildSide';
  const button = (label: string, on: () => void, cls = '') => {
    const b = document.createElement('button');
    b.textContent = label; b.className = cls;
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); on(); mark(); });
    return b;
  };
  const pick = new Map<string, HTMLButtonElement>();
  const kinds = [...o.kinds(), 'erase'];
  bar.style.setProperty('--n', String(kinds.length));       // the buttons share the bar's width (src/style.css)
  for (const k of kinds) { const b = button(k === 'erase' ? '🧽' : ICON[k] ?? k.slice(0, 2), () => { chosen = k; }, 'piece'); b.dataset.kind = k; pick.set(k, b); bar.append(b); }
  side.append(button('✅', () => done(), 'end'), button('↩️', () => { quarter = (quarter + 1) % 4; frame(); }), button('↪️', () => { quarter = (quarter + 3) % 4; frame(); }));
  const mark = () => { for (const [k, b] of pick) b.classList.toggle('sel', k === chosen); };
  mark();

  // ---- a tap on the plot: the nearest top of a column within REACH_PX ----
  const cells = () => {
    const out: { x: number; z: number; sx: number; sy: number; px: number }[] = [];
    for (let z = 0; z < grid.d; z++) for (let x = 0; x < grid.w; x++) {
      const c = local(x, z), top = project(toWorld(c.clone().setY(topY(x, z))));
      const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([a, b]) => project(toWorld(c.clone().add(new THREE.Vector3(a, 0, b)))));
      if (!top || corners.some((s) => !s)) continue;
      const xs = corners.map((s) => s!.x), ys = corners.map((s) => s!.y);
      out.push({ x, z, sx: top.x, sy: top.y, px: Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) });
    }
    return out;
  };
  const tap = (e: PointerEvent) => {
    let best: { x: number; z: number } | null = null, bd = REACH_PX;
    for (const c of cells()) { const d = Math.hypot(c.sx - e.clientX, c.sy - e.clientY); if (d < bd) { bd = d; best = c; } }
    if (!best) return;
    if (chosen === 'erase') { const p = erase(grid, best.x, best.z); if (p) { changed(); o.onErased?.(best.x, best.z, p.kind); } }
    else if (put(grid, best.x, best.z, chosen, quarter)) changed(chosen);
  };

  const placed0 = counts(grid);
  let end: BuildEnd | null = null;
  const handle: BuildHandle = {
    grid,
    put: (x, z, kind, rot = 0) => { const ok = put(grid, x, z, kind, rot); if (ok) changed(kind); return ok; },
    erase: (x, z) => { const p = erase(grid, x, z); if (p) { changed(); o.onErased?.(x, z, p.kind); } return !!p; },
    turn: (q) => { quarter = ((q % 4) + 4) % 4; frame(); },
    cells,
    close: () => done(),
  };
  await playScene(o.stage, 'build', async () => {
    building = handle;
    // the roofs hidden while she builds: from above they would cover the very walls she puts
    o.view.inside(true);
    // she stands at the plot's near edge, facing it
    const near = toWorld(local((grid.w - 1) / 2, -1.2));
    g.hero.root.position.set(near.x, g.groundY(near.x, near.z), near.z);
    g.hero.heading = o.yaw;
    frame();
    document.body.append(bar, side);
    canvas.addEventListener('pointerdown', tap);
    addEventListener('resize', frame);
    await new Promise<void>((ok) => { done = ok; });
    canvas.removeEventListener('pointerdown', tap);
    removeEventListener('resize', frame);
    bar.remove(); side.remove();
    o.view.inside(false);
    g.camTask = null;
    if (camera.fov !== fov0) { camera.fov = fov0; camera.updateProjectionMatrix(); }
    const exit = o.exit ?? toWorld(local((grid.w - 1) / 2, -1.6));
    g.hero.root.position.set(exit.x, g.groundY(exit.x, exit.z), exit.z);
    // she faces the plot, the camera behind her: on a phone the camera does not turn after her by itself, and the view
    // turned round the plot would look at her through the house (the testing plot, 2026-12-06)
    g.hero.heading = Math.atan2(o.origin.x - exit.x, o.origin.z - exit.z);
    g.cam.yaw = g.hero.heading + Math.PI;
    const now = counts(grid), placed: Record<string, number> = {};
    for (const [k, n] of Object.entries(now)) if (n > (placed0[k] ?? 0)) placed[k] = n - (placed0[k] ?? 0);
    end = { placed, roof: roofsOf(grid).length > 0 };
  });
  building = null;
  return end;
}

/** How tall the column of a cell is, for the walkthrough (its pieces). */
export const columnOf = (g: Grid, x: number, z: number) => heightAt(g, x, z);
