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
import { MAX_KINDS, counts, erase, heightAt, kindFits, loadBuild, put, storeBuild, type Grid, type Piece } from './grid';
import { t, tf } from '../../ui/strings';
import { shapeGeometry, shapeOf, tintOf } from './pieces';
import { roofsOf, tallOf } from './roof';
import type { BuildView } from './render';
import { fitPlot } from './fit';
import { coverBubble } from '../../ui/bubble-cover';

/** The camera of the building: its lens (deg; 0 - the game's own), how steeply it looks down (rad), the room of the bar (px). */
export const FRAME = { lens: 30, slant: 1.1, bar: 64 };
/** px kept free round the plot's frame: from the counters, the column of buttons and the bar. */
export const FIT_ROOM = 8;
/** The soft grid of the cells while she builds: its colour, how much of it shows, how high over the ground (m). */
export const GRID_COLOUR = '#ffffff', GRID_OPACITY = 0.35, GRID_LIFT = 0.03;
/** The ghost of the piece under the finger: how much of it shows, and the eraser's tint of the piece it would take. */
export const GHOST_OPACITY = 0.55, GHOST_ERASE = '#ff7a7a';
/** A side of a cell, as the finger nearest: 0 - its near edge (z low), 1 - right (x high), 2 - far, 3 - left. */
export type Side = 0 | 1 | 2 | 3;
/** Where a finger points on the plot: a cell, and the side of it the finger is nearest (for the walls on the edges, build v2). */
export interface Target { x: number; z: number; side?: Side }
/**
 * How many kinds a page of the gifts holds (PLAY-65): as many as the plain page has (PLOT_KINDS, ./pieces.ts), so the bar
 * keeps its width - with the eraser and the 🎁 that turns the pages, 13 buttons: 50 px each in the browser's tab of 757 px.
 */
export const GIFT_PAGE = 11;
/** The icon of each kind on the bar (a kind not here shows its first letters). */
export const ICON: Record<string, string> = {
  floor: '🟫', bed: '🌱', wall: '🧱', wall_rose: '🌸', wall_sky: '🩵', wall_window: '🪟', door: '🚪', fence: '🪵', path: '🪨', flowerbed: '🌷', lamp: '🏮',
  bench: '🪑', pethouse: '🛖',
  // the home's (./pieces.ts HOME_SHAPES)
  feeder: '🥣', gate: '🚧', cot: '🛏️', table: '🍽️',
  // the worlds' own (./pieces.ts WORLD_SHAPES)
  rosearch: '🌹', belllamp: '🔔', logwall: '🌲', stump: '🟤', shellfence: '🐚', coralbed: '🪸', gingerwall: '🍪', candylamp: '🍭', cloudstep: '☁️', vane: '🧭',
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
  /** The plain kinds (always hers): the first page of the bar. */
  kinds(): readonly string[];
  /**
   * The kinds given to her for tasks (PLAY-65), in the place's order: pages of GIFT_PAGE after the plain one, turned by 🎁
   * (plain → gifts → gifts 2 → plain); a gift is never hidden - one of which none is left shows dimmed with its 0.
   */
  gifts?(): readonly string[];
  /** Whether a piece of `kind` may be put now (a gift none of which is left: no); by default yes. */
  canPut?(kind: string): boolean;
  /** The number on a kind's button: how many more may be put (a gift); null - none (a plain kind). */
  count?(kind: string): number | null;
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
  /** What a finger at (x, y) px points at: a cell and its nearest side, or none (past the plot). */
  hit(x: number, y: number): Target | null;
  /** «Скасувати»: the last change taken back; false - nothing to take back. */
  undo(): boolean;
  /** The turn the next piece is put with (0-3, 🔄). */
  spin(): number;
  close(): void;
}
export let building: BuildHandle | null = null;

export async function openBuild(g: Game, o: BuildOptions): Promise<BuildEnd | null> {
  const read = loadBuild(o.ws, o.size);
  if (read.state === 'newer' || building) return null;
  const grid = read.grid;
  const { camera } = g, canvas = g.renderer.domElement;
  let chosen = o.kinds()[0] ?? 'wall', quarter = 0, done: () => void = () => {};
  // the turn a piece is put with: its own (🔄), not the camera's - she turns the view round the plot and the door she
  // turned stays turned (Б1, 2026-12-09); at the opening it faces her, as before
  let spin = 0;
  /** What she did while building, last last: «Скасувати» takes it back (put - taken away, taken away - put back). */
  const history: ({ did: 'put'; x: number; z: number; kind: string } | { did: 'erase'; x: number; z: number; piece: Piece })[] = [];
  const fov0 = camera.fov;
  const local = (x: number, z: number) => new THREE.Vector3(x - grid.w / 2 + 0.5, 0, z - grid.d / 2 + 0.5);
  const toWorld = (p: THREE.Vector3) => p.applyAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw).add(new THREE.Vector3(o.origin.x, o.origin.y, o.origin.z));
  const topY = (x: number, z: number) => grid.cols[x + z * grid.w].reduce((y, p) => y + tallOf(p.kind), 0);
  const project = (p: THREE.Vector3) => { const s = p.clone().project(camera); return s.z > 1 ? null : { x: ((s.x + 1) / 2) * innerWidth, y: ((1 - s.y) / 2) * innerHeight }; };

  // the camera fitted (./fit.ts): the plot whole - its ground and its columns three high - in the free box of the screen,
  // under the counters, left of the column of buttons, over the bar (Б1, 2026-12-09: the near row lay under the bar)
  const frame = () => {
    if (FRAME.lens) { camera.fov = FRAME.lens; camera.updateProjectionMatrix(); }
    const yaw = o.yaw + Math.PI + (quarter * Math.PI) / 2;
    const points: THREE.Vector3[] = [];
    for (const y of [0, grid.h]) for (const [x, z] of [[-0.5, -0.5], [grid.w - 0.5, -0.5], [grid.w - 0.5, grid.d - 0.5], [-0.5, grid.d - 0.5]]) points.push(toWorld(local(x, z).setY(y)));
    const fit = fitPlot({ fov: camera.fov, w: innerWidth, h: innerHeight, yaw, pitch: FRAME.slant, points, box: freeBox(), center: new THREE.Vector3(o.origin.x, o.origin.y + 0.5, o.origin.z) });
    g.camTask = { target: fit.target, yaw, pitch: FRAME.slant, dist: fit.dist, catAt: g.cat.root.position.clone() };
  };
  /** The free part of the screen: under the counters, left of the buttons' column, over the bar - FIT_ROOM px from each. */
  const freeBox = () => {
    const r = (el: Element | null) => (el && el.isConnected ? el.getBoundingClientRect() : null);
    const hud = r(document.getElementById('hud')), sideR = r(side), barR = r(bar);
    const box = {
      left: FIT_ROOM, right: (sideR?.width ? sideR.left : innerWidth - FRAME.bar) - FIT_ROOM,
      top: (hud?.height ? hud.bottom : 0) + FIT_ROOM, bottom: (barR?.height ? barR.top : innerHeight - FRAME.bar) - FIT_ROOM,
    };
    // a page not laid out yet (or a window too small for it): the window less the bar
    return box.right - box.left < 50 || box.bottom - box.top < 50 ? { left: 0, right: innerWidth, top: 0, bottom: Math.max(50, innerHeight - FRAME.bar) } : box;
  };
  const changed = (kind?: string) => {
    // not written is never silent (it cannot be while `kindFits` holds the kinds and a later version keeps the building
    // shut): the console says so, and the walkthrough fails on it
    if (!storeBuild(o.ws, grid)) console.warn(`the building: the plot was not written into the save (${Object.keys(counts(grid)).length} kinds)`);
    g.persist();
    o.view.update(grid);
    if (kind) o.onPlaced?.(kind, counts(grid)[kind] ?? 0);
    numbers();      // the numbers of the gifts left, after the place counted the piece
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
  // the pages of the bar: the plain kinds, then the gifts (PLAY-65), GIFT_PAGE at a time each (the plain ones grew past
  // a page with the home's, 2026-12-07); the eraser on each, the 🎁 last - it turns them all, its badge the page's number
  const gifts = o.gifts?.() ?? [], plain = [...o.kinds()];
  const pages: string[][] = [];
  for (let i = 0; i < plain.length; i += GIFT_PAGE) pages.push(plain.slice(i, i + GIFT_PAGE));
  if (!pages.length) pages.push([]);
  for (let i = 0; i < gifts.length; i += GIFT_PAGE) pages.push(gifts.slice(i, i + GIFT_PAGE));
  let page = 0;
  const widest = Math.max(...pages.map((p) => p.length)) + 3 + (pages.length > 1 ? 1 : 0);
  bar.style.setProperty('--n', String(widest));       // the buttons share the bar's width (src/style.css), the same on every page
  const pick = new Map<string, HTMLButtonElement>();
  const piece = (k: string) => {
    const b = button(k === 'erase' ? '🧽' : ICON[k] ?? ICON[shapeOf(k) === 'window' ? 'wall_window' : shapeOf(k) ?? ''] ?? k.slice(0, 2), () => { chosen = k; }, 'piece');
    b.dataset.kind = k; pick.set(k, b);
    // a gift's colour on its button (the icon is its shape's: a lilac wall and a green one would look the same)
    if (gifts.includes(k)) { b.classList.add('gift'); b.style.setProperty('--tint', `#${tintOf(k).getHexString()}`); }
    return b;
  };
  for (const k of [...pages.flat(), 'erase']) piece(k);
  // 🔄 turns the piece a quarter (the ghost shows it), 🔙 «Скасувати» takes the last change back (dim when none)
  const turnPiece = button('🔄', () => { spin = (spin + 1) % 4; if (aim) showGhost(aim); }, 'spin');
  const undoBtn = button('🔙', () => { undo(); }, 'undo');
  turnPiece.title = t('build_turn'); undoBtn.title = t('build_undo');
  const undoState = () => { undoBtn.classList.toggle('none', !history.length); };
  const turnPage = pages.length > 1 ? button('🎁', () => { page = (page + 1) % pages.length; lay(); }, 'pages') : null;
  const numbers = () => {
    for (const [k, b] of pick) {
      const n = k === 'erase' ? null : o.count?.(k) ?? null;
      let badge = b.querySelector('.n') as HTMLElement | null;
      if (n === null) { badge?.remove(); b.classList.remove('none'); continue; }
      if (!badge) { badge = document.createElement('b'); badge.className = 'n'; b.append(badge); }
      badge.textContent = String(n);
      b.classList.toggle('none', n <= 0);
    }
  };
  // a page laid: its kinds, the eraser, the 🎁 that shows which page this is (a number on it on the pages of the gifts)
  const lay = () => {
    bar.replaceChildren(...pages[page].map((k) => pick.get(k)!), pick.get('erase')!, turnPiece, undoBtn, ...(turnPage ? [turnPage] : []));
    bar.dataset.page = String(page);
    if (turnPage) {
      turnPage.classList.toggle('sel', page > 0);
      let badge = turnPage.querySelector('.n') as HTMLElement | null;
      if (page === 0) badge?.remove();
      else { if (!badge) { badge = document.createElement('b'); badge.className = 'n'; turnPage.append(badge); } badge.textContent = String(page); }
    }
    numbers();
  };
  lay();
  undoState();
  side.append(button('✅', () => done(), 'end'), button('↩️', () => { quarter = (quarter + 1) % 4; frame(); }), button('↪️', () => { quarter = (quarter + 3) % 4; frame(); }));
  const mark = () => { for (const [k, b] of pick) b.classList.toggle('sel', k === chosen); };
  mark();
  // a kind past the field's MAX_KINDS (./grid.ts) is not put, and she is told why: a note over the plot, no voice
  const note = document.createElement('div'); note.id = 'buildNote'; note.className = 'hidden';
  let noteTimer: ReturnType<typeof setTimeout> | null = null;
  const full = (kind: string) => {
    if (kindFits(grid, kind)) return false;
    note.textContent = tf('build_kinds_full', { n: MAX_KINDS }); note.className = '';
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note.className = 'hidden'; }, 3500);
    return true;
  };
  const may = (kind: string) => (o.canPut?.(kind) ?? true) && !full(kind);

  // ---- every cell's top on the screen (the walkthrough's levers: where to put a finger) ----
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
  // ---- every change goes through these two: written, drawn, and kept for «Скасувати» ----
  const putAt = (x: number, z: number, kind: string, rot: number) => {
    if (!may(kind) || !put(grid, x, z, kind, rot)) return false;
    history.push({ did: 'put', x, z, kind }); changed(kind); undoState(); return true;
  };
  const takeAway = (x: number, z: number) => {
    const p = erase(grid, x, z);
    if (!p) return false;
    history.push({ did: 'erase', x, z, piece: p }); changed(); o.onErased?.(x, z, p.kind); undoState(); return true;
  };
  /** The last change taken back: a piece put - taken away again; a piece taken away - put back as it stood (a bed comes back empty). */
  const undo = () => {
    const h = history.pop();
    if (!h) return false;
    if (h.did === 'put') { const c = grid.cols[h.x + h.z * grid.w]; if (c.at(-1)?.kind === h.kind) { c.pop(); changed(); o.onErased?.(h.x, h.z, h.kind); } }
    else if (put(grid, h.x, h.z, h.piece.kind, h.piece.rot)) changed();
    undoState();
    return true;
  };

  // ---- where a finger points: the cell whose top its ray meets (the highest such top, nearest the eye), and the side
  // of that cell it is nearest - a target ready for the walls on the cells' edges (build v2, the customer's «по стенам -
  // первый вариант», 2026-12-09); outside the plot - none: a touch of the grass past its edge puts nothing (Б1) ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hitAt = new THREE.Vector3();
  const back = new THREE.Vector3(0, 1, 0);
  const target = (cx: number, cy: number): Target | null => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let best: Target | null = null, bestY = -Infinity;
    // the heights the ray is tried at: the ground and each column's top; a column at least that tall is hit there - on its
    // top, or through its side (a finger on a wall's face points at that wall's cell)
    for (const y of new Set([0, ...grid.cols.map((_, i) => topY(i % grid.w, Math.floor(i / grid.w)))])) {
      plane.set(back, -(o.origin.y + y));
      if (!ray.ray.intersectPlane(plane, hitAt)) continue;
      // into the plot's own frame: its middle at 0, turned back by its yaw, a cell a metre
      const p = hitAt.sub(new THREE.Vector3(o.origin.x, o.origin.y, o.origin.z)).applyAxisAngle(back, -o.yaw);
      const fx = p.x + grid.w / 2, fz = p.z + grid.d / 2, x = Math.floor(fx), z = Math.floor(fz);
      if (x < 0 || z < 0 || x >= grid.w || z >= grid.d || topY(x, z) < y || y <= bestY) continue;
      const u = fx - x, v = fz - z, edges = [v, 1 - u, 1 - v, u];
      best = { x, z, side: edges.indexOf(Math.min(...edges)) as Side }; bestY = y;
    }
    return best;
  };
  const apply = (t: Target) => {
    if (chosen === 'erase') takeAway(t.x, t.z);
    else putAt(t.x, t.z, chosen, turnOf());
  };
  /** The turn a piece is put with (its own, 🔄). */
  const turnOf = () => spin;

  // ---- the ghost: the chosen piece, half seen, where it will stand while the finger is down (the eraser: the top
  // piece it would take, reddened); let go on a cell - put, past the edge - nothing (Б1) ----
  const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: GHOST_OPACITY, depthWrite: false, roughness: 0.9 });
  let ghost: THREE.Mesh | null = null, ghostKey = '';
  const showGhost = (t: Target | null) => {
    const kind = !t ? null : chosen === 'erase' ? grid.cols[t.x + t.z * grid.w].at(-1)?.kind ?? null : chosen;
    const shape = kind ? shapeOf(kind) : null;
    if (!t || !shape || (chosen !== 'erase' && !may(chosen))) { if (ghost) ghost.visible = false; return; }
    if (ghostKey !== shape) {
      if (ghost) { o.view.group.remove(ghost); ghost.geometry.dispose(); }
      ghost = new THREE.Mesh(shapeGeometry(shape).body, ghostMat); ghost.name = 'build-ghost'; ghost.renderOrder = 2; ghostKey = shape;
      o.view.group.add(ghost);
    }
    const erasing = chosen === 'erase', top = grid.cols[t.x + t.z * grid.w];
    const y = erasing ? top.slice(0, -1).reduce((s, p) => s + tallOf(p.kind), 0) : topY(t.x, t.z);
    ghost!.position.set(t.x - grid.w / 2 + 0.5, y + (erasing ? 0.02 : 0), t.z - grid.d / 2 + 0.5);
    ghost!.rotation.set(0, ((erasing ? top.at(-1)!.rot : turnOf()) * Math.PI) / 2, 0);
    ghostMat.color.set(erasing ? GHOST_ERASE : '#ffffff');
    ghost!.visible = true;
  };
  let finger: number | null = null, aim: Target | null = null;
  const down = (e: PointerEvent) => {
    if (finger !== null) return;
    finger = e.pointerId; aim = target(e.clientX, e.clientY); showGhost(aim);
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* a finger the page lost */ }
  };
  const move = (e: PointerEvent) => { if (e.pointerId !== finger) return; aim = target(e.clientX, e.clientY); showGhost(aim); };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    finger = null; showGhost(null);
    const t = target(e.clientX, e.clientY);
    if (t) apply(t);
    aim = null;
  };
  const cancel = (e: PointerEvent) => { if (e.pointerId === finger) { finger = null; aim = null; showGhost(null); } };

  // ---- the soft grid of the cells, only while she builds (one draw; none outside the building) ----
  const lines: number[] = [];
  for (let i = 0; i <= grid.w; i++) { const a = toWorld(local(i - 0.5, -0.5).setY(GRID_LIFT)), b = toWorld(local(i - 0.5, grid.d - 0.5).setY(GRID_LIFT)); lines.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  for (let j = 0; j <= grid.d; j++) { const a = toWorld(local(-0.5, j - 0.5).setY(GRID_LIFT)), b = toWorld(local(grid.w - 0.5, j - 0.5).setY(GRID_LIFT)); lines.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  const gridGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const gridLines = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: GRID_COLOUR, transparent: true, opacity: GRID_OPACITY, depthWrite: false }));
  gridLines.name = 'build-grid'; gridLines.renderOrder = 1;

  const placed0 = counts(grid);
  let end: BuildEnd | null = null;
  const handle: BuildHandle = {
    grid,
    put: (x, z, kind, rot = 0) => putAt(x, z, kind, rot),
    erase: (x, z) => takeAway(x, z),
    undo: () => undo(),
    spin: () => spin,
    turn: (q) => { quarter = ((q % 4) + 4) % 4; frame(); },
    cells,
    hit: (x: number, y: number) => target(x, y),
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
    g.scene.add(gridLines);
    // the cat's bubble of a line said before the building is put out of sight (it hung over the plot, «З поверненням!…»,
    // the frames of 2026-12-09); a new line - a word of the building - comes back in it (the lead's word (а), 2026-12-09)
    const words = document.getElementById('bubbleText'), seen = words?.textContent ?? '';
    coverBubble('build', true);
    const told = words ? new MutationObserver(() => { if (words.textContent !== seen) { coverBubble('build', false); told?.disconnect(); } }) : null;
    if (words) told!.observe(words, { childList: true, characterData: true, subtree: true });
    document.body.append(bar, side, note);
    frame();      // after the bar and the buttons are on the page: the free box is measured round them
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
    addEventListener('resize', frame);
    await new Promise<void>((ok) => { done = ok; });
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
    if (ghost) { o.view.group.remove(ghost); ghost.geometry.dispose(); }
    ghostMat.dispose();
    removeEventListener('resize', frame);
    bar.remove(); side.remove(); note.remove(); if (noteTimer) clearTimeout(noteTimer);
    told?.disconnect(); coverBubble('build', false);
    g.scene.remove(gridLines); gridGeo.dispose(); (gridLines.material as THREE.Material).dispose();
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
