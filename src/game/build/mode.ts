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
import { roleOf, shapeGeometry, shapeOf } from './pieces';
import { SEASON_OF, isSeasonShape } from './season-gifts';
import { RESERVE_FAMILY, isReserveShape } from './reserve-gifts';
import { YARD_SHAPES, isModelShape, modelTexture } from './yard';
import { ICON_KINDS, iconOf } from './icons';
import { roofsOf, tallOf } from './roof';
import type { BuildView } from './render';
import { fitPlot } from './fit';
import { coverBubble } from '../../ui/bubble-cover';
import { edgeAt, edgeCounts, edgeTop, eraseEdge, loadEdges, onEdge, putEdge, storeEdges, type Axis, type Edges } from './edges';
import { edgeMatrix } from './render';

/** The camera of the building: its lens (deg; 0 - the game's own), how steeply it looks down (rad), the room of the bar (px). */
export const FRAME = { lens: 30, slant: 1.1, bar: 64 };
/** px kept free round the plot's frame: from the counters, the column of buttons and the bar. */
export const FIT_ROOM = 8;
/** The soft grid of the cells while she builds: its colour, how much of it shows, how high over the ground (m). */
export const GRID_COLOUR = '#ffffff', GRID_OPACITY = 0.35, GRID_LIFT = 0.03;
/** The ghost of the piece under the finger: how much of it shows, and the eraser's tint of the piece it would take. */
export const GHOST_OPACITY = 0.55, GHOST_ERASE = '#ff7a7a';
/** ms after a piece put or taken within which a line begun is the building's word (shown while she builds). */
export const WORD_AFTER_MS = 4000;
/** The points of a cell's top tried for where a finger finds it (its middle first). */
const SPOTS = [[0, 0], ...[0.3, -0.3].flatMap((a) => [[0, a], [a, 0]]), ...[0.3, -0.3].flatMap((a) => [[a, a], [a, -a]])] as const;
/** A side of a cell, as the finger nearest: 0 - its near edge (z low), 1 - right (x high), 2 - far, 3 - left. */
export type Side = 0 | 1 | 2 | 3;
/** Where a finger points on the plot: a cell, and the side of it the finger is nearest (for the walls on the edges, build v2). */
export interface Target { x: number; z: number; side?: Side }
/** An edge of the plot (./edges.ts): the line x = i or z = i, over the cell j along it. */
export interface EdgeAt { axis: Axis; i: number; j: number }
/** The edge of a target's side: the near (z) and far (z + 1) lines z over the cell x, the left (x) and right (x + 1) lines x over the cell z. */
export function edgeOfTarget(t: Target): EdgeAt | null {
  if (t.side === undefined) return null;
  return t.side === 0 ? { axis: 'z', i: t.z, j: t.x } : t.side === 2 ? { axis: 'z', i: t.z + 1, j: t.x }
    : t.side === 3 ? { axis: 'x', i: t.x, j: t.z } : { axis: 'x', i: t.x + 1, j: t.z };
}
/** The groups of the bar (Б1; the customer's «1,2,3,4 - да», 2026-12-09 12:02) and the word on each tab. */
export const GROUPS = ['house', 'garden', 'yard', 'year'] as const;
export type Group = (typeof GROUPS)[number];
const GROUP_WORD = { house: 'build_house', garden: 'build_garden', yard: 'build_yard', year: 'build_year' } as const;
/** The word of a family of the gifts of the seasons (its button's title): the season's. */
const SEASON_WORD = { winter: 'build_winter', spring: 'build_spring', summer: 'build_summer', autumn: 'build_autumn' } as const;
/**
 * The family of a kind - one button of the bar: a window of any colour, else its role (./pieces.ts roleOf: a wall of any
 * colour and the worlds' log and gingerbread walls; a lantern and the worlds' bell and candy lanterns and the vane; a
 * bench and the stump), but the home's own shapes, each its own (the role of a cot, a table or the wardrobe is a bench's: in
 * her way), and the rare clock and chandelier; the star window is a window. The yard's pieces of the model (./yard.ts
 * YARD_SHAPES) are one family, «Подвір'я» (`farmyard`), but the scarecrow, its own in the garden; the worlds' five of the
 * model go by their role (a bench, the cloud step).
 */
export function familyOf(kind: string): string {
  if (shapeOf(kind) === 'window' || kind === 'starwindow') return 'window';
  const base = kind.split('_')[0];
  if (isSeasonShape(base)) return SEASON_OF[base];
  if (isReserveShape(base)) return RESERVE_FAMILY;
  if (base === 'scarecrow') return 'scarecrow';
  if (base === 'vanity') return 'closet';   // her dressing table, now only furniture, sits in the wardrobe's button: one more would crowd the bar
  if ((YARD_SHAPES as readonly string[]).includes(base)) return 'farmyard';
  return (['feeder', 'gate', 'cot', 'table', 'closet', 'clock', 'chandelier', 'pen'] as string[]).includes(base) ? base : roleOf(kind);
}
/**
 * The group of a family: the house - its floor, walls, windows, door and furniture; the garden - the beds and paths; the
 * year - the gifts of the seasons, a family a season (./season-gifts.ts); the yard - the rest. The pen and the reserve's five
 * (./reserve-gifts.ts) go by the feeder in the garden: the yard's tab is full on a phone.
 */
export function groupOf(family: string): Group {
  if (family in SEASON_WORD) return 'year';
  if (['floor', 'wall', 'window', 'door', 'cot', 'table', 'closet', 'clock', 'chandelier'].includes(family)) return 'house';
  if (['bed', 'flowerbed', 'coralbed', 'path', 'feeder', 'scarecrow', 'pen'].includes(family)) return 'garden';
  return 'yard';
}
/** The icon of each kind on the bar (a kind not here shows its first letters). */
export const ICON: Record<string, string> = {
  floor: '🟫', bed: '🌱', wall: '🧱', wall_rose: '🌸', wall_sky: '🩵', wall_window: '🪟', door: '🚪', fence: '🪵', path: '🪨', flowerbed: '🌷', lamp: '🏮',
  bench: '🪑', pethouse: '🛖', snowman: '⛄', sled: '🛷', icelamp: '🏮', sugarflake: '❄️', birdtable: '🐦',
  pysanka: '🥚', snowdrops: '🌼', pond: '🐟', lollyflowers: '🍭', starlinghouse: '🐦', wreath: '💐', berrybasket: '🧺', bigshell: '🐚',
  sheaf: '🌾', kite: '🪁', leafpile: '🍁', bigacorn: '🌰', anchor: '⚓', fairscales: '⚖️', storknest: '🪺',
  // the home's (./pieces.ts HOME_SHAPES)
  feeder: '🥣', gate: '🚧', cot: '🛏️', table: '🍽️', closet: '👗', vanity: '🪞',
  // the worlds' own (./pieces.ts WORLD_SHAPES)
  rosearch: '🌹', belllamp: '🔔', logwall: '🌲', stump: '🟤', shellfence: '🐚', coralbed: '🪸', gingerwall: '🍪', candylamp: '🍭', cloudstep: '☁️', vane: '🧭',
  // the rare ones of a run of days at the board (./pieces.ts RARE_SHAPES)
  starwindow: '⭐', clock: '🕰️', chandelier: '💎',
  // the pen for the babies of the reserve (./pieces.ts PEN_SHAPES)
  pen: '🐾',
  // the domino of «Ланцюжок доміно» (./domino.ts)
  domino: '🎲',
  // the reserve's, a baby saved each (./reserve-gifts.ts)
  trailcam: '📷', burrow: '🐹', reeds: '🐸', cactus: '🌵', floe: '🧊',
  // the model's of the yard (./yard.ts)
  wheelbarrow: '🛒', waterbarrel: '🛢️', haystack: '🌾', scarecrow: '🧑‍🌾', well: '🪣', beehive: '🐝', coop: '🐔', windmill: '🌬️',
  bridge: '🌉', stumphouse: '🍄', pier: '⚓', eclairbench: '🥐', cloudswing: '🎠',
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
  /**
   * A kind shown before it is hers (a gift of a season not given yet, ./season-gifts.ts): dim, no number, never chosen -
   * a finger on it shows `hint` over the plot.
   */
  unearned?(kind: string): boolean;
  /** The note a finger on an unearned kind shows: where it comes from. */
  hint?(kind: string): string;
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
  /** The walls, windows and doors on the edges (./edges.ts), and putting and taking them by a lever. */
  readonly edges: Edges;
  putEdge(axis: Axis, i: number, j: number, kind: string, rot?: number): boolean;
  eraseEdge(axis: Axis, i: number, j: number): boolean;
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
  // the walls, windows and doors on the cells' edges (./edges.ts; the customer's «по стенам - первый вариант», 2026-12-09):
  // a field of their own; a later version of it - the building does not open either
  const readE = loadEdges(o.ws, o.size);
  if (readE.state === 'newer') return null;
  const edges = readE.edges;
  /** What stands of each kind, in the cells and on the edges. */
  const allCounts = () => { const n = { ...counts(grid) }; for (const [k, m] of Object.entries(edgeCounts(edges))) n[k] = (n[k] ?? 0) + m; return n; };
  const { camera } = g, canvas = g.renderer.domElement;
  let chosen = o.kinds()[0] ?? 'wall', quarter = 0, done: () => void = () => {};
  // the turn a piece is put with: its own (🔄), not the camera's - she turns the view round the plot and the door she
  // turned stays turned (Б1, 2026-12-09); at the opening it faces her, as before
  let spin = 0;
  /** What she did while building, last last: «Скасувати» takes it back (put - taken away, taken away - put back). */
  const history: ({ did: 'put'; x: number; z: number; kind: string } | { did: 'erase'; x: number; z: number; piece: Piece }
    | { did: 'putEdge'; e: EdgeAt; kind: string } | { did: 'eraseEdge'; e: EdgeAt; piece: Piece })[] = [];
  const fov0 = camera.fov;
  const local = (x: number, z: number) => new THREE.Vector3(x - grid.w / 2 + 0.5, 0, z - grid.d / 2 + 0.5);
  const toWorld = (p: THREE.Vector3) => p.applyAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw).add(new THREE.Vector3(o.origin.x, o.origin.y, o.origin.z));
  const topY = (x: number, z: number) => grid.cols[x + z * grid.w].reduce((y, p) => y + tallOf(p.kind), 0);
  const project = (p: THREE.Vector3) => { const s = p.clone().project(camera); return s.z > 1 ? null : { x: ((s.x + 1) / 2) * innerWidth, y: ((1 - s.y) / 2) * innerHeight }; };

  // the camera fitted (./fit.ts): the plot's ground whole in the free box of the screen, over the bar and left of the
  // column of buttons (Б1, 2026-12-09: the near row lay under the bar)
  const frame = () => {
    if (FRAME.lens) { camera.fov = FRAME.lens; camera.updateProjectionMatrix(); }
    const yaw = o.yaw + Math.PI + (quarter * Math.PI) / 2;
    const points: THREE.Vector3[] = [];
    // the plot's ground (its corners): what a finger taps. Its columns three high and the counters at the top are let
    // out - with them in, a cell was 22-28 px on the phone and 15-18 in the browser's tab (the frames of Б1, 2026-12-09);
    // the far edge is narrow and stands in the middle, clear of the counters at the left and the buttons at the right
    for (const [x, z] of [[-0.5, -0.5], [grid.w - 0.5, -0.5], [grid.w - 0.5, grid.d - 0.5], [-0.5, grid.d - 0.5]]) points.push(toWorld(local(x, z)));
    const fit = fitPlot({ fov: camera.fov, w: innerWidth, h: innerHeight, yaw, pitch: FRAME.slant, points, box: freeBox(), center: new THREE.Vector3(o.origin.x, o.origin.y + 0.5, o.origin.z) });
    g.camTask = { target: fit.target, yaw, pitch: FRAME.slant, dist: fit.dist, catAt: g.cat.root.position.clone() };
  };
  /** The free part of the screen: left of the buttons' column, over the bar, FIT_ROOM px from each and from the top. */
  const freeBox = () => {
    const r = (el: Element | null) => (el && el.isConnected ? el.getBoundingClientRect() : null);
    const sideR = r(side), barR = r(bar);
    const box = {
      left: FIT_ROOM, right: (sideR?.width ? sideR.left : innerWidth - FRAME.bar) - FIT_ROOM,
      top: FIT_ROOM, bottom: (barR?.height ? barR.top : innerHeight - FRAME.bar) - FIT_ROOM,
    };
    // a page not laid out yet (or a window too small for it): the window less the bar
    return box.right - box.left < 50 || box.bottom - box.top < 50 ? { left: 0, right: innerWidth, top: 0, bottom: Math.max(50, innerHeight - FRAME.bar) } : box;
  };
  let wordUntil = -Infinity;      // a line begun before this is a word of the building (shown in the bubble)
  const changed = (kind?: string) => {
    wordUntil = performance.now() + WORD_AFTER_MS;
    // not written is never silent (it cannot be while `kindFits` holds the kinds and a later version keeps the building
    // shut): the console says so, and the walkthrough fails on it
    if (!storeBuild(o.ws, grid)) console.warn(`the building: the plot was not written into the save (${Object.keys(counts(grid)).length} kinds)`);
    g.persist();
    if (!storeEdges(o.ws, edges)) console.warn('the building: the edges were not written into the save');
    o.view.update(grid, edges);
    if (kind) o.onPlaced?.(kind, allCounts()[kind] ?? 0);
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
  // the bar (Б1, the customer's «1,2,3,4 - да» of 2026-12-09 12:02): three groups - «Дім», «Город», «Двір» - as tabs at its
  // start, then one button a family of pieces (a shape with its colours and the worlds' forms of its role), then the
  // eraser, 🔄 and ↩️. A family of more than one kind opens a row of its kinds over the bar (#buildSwatch): a colour, a
  // world's form, each with its picture and, a gift, how many are left; the one chosen stays on the family's button.
  const gifts = o.gifts?.() ?? [], have = [...new Set([...o.kinds(), ...gifts])];
  const families = new Map<string, string[]>();
  for (const k of have) { const f = familyOf(k); families.set(f, [...(families.get(f) ?? []), k]); }
  const pickOf = new Map<string, string>([...families].map(([f, ks]) => [f, ks.find((k) => !o.unearned?.(k)) ?? ks[0]]));     // the kind each family's button puts
  let group: Group = GROUPS.find((gr) => [...families.keys()].some((f) => groupOf(f) === gr)) ?? 'house';
  chosen = pickOf.get([...families.keys()].find((f) => groupOf(f) === group) ?? '') ?? chosen;
  // the tabs shown are the groups she has something of; the room of the bar counts the three first ones always, as
  // before, and the year's once a gift of a season is hers
  const shown = GROUPS.filter((gr) => [...families.keys()].some((f) => groupOf(f) === gr));
  const widest = Math.max(...GROUPS.map((gr) => [...families.keys()].filter((f) => groupOf(f) === gr).length)) + GROUPS.length - (shown.includes('year') ? 0 : 1) + 3;
  bar.style.setProperty('--n', String(widest));       // the buttons share the bar's width (src/style.css), the same in every group
  /** A kind's face on a button: its picture (./icons.ts), else its emoji. */
  const face = (b: HTMLButtonElement, k: string) => {
    if (ICON_KINDS.includes(k)) { const img = document.createElement('img'); img.src = iconOf(k); img.alt = ''; img.draggable = false; b.replaceChildren(img); }
    else b.textContent = ICON[k] ?? ICON[shapeOf(k) ?? ''] ?? k.slice(0, 2);
  };
  const tabs = new Map<Group, HTMLButtonElement>(GROUPS.map((gr) => {
    const b = button(t(GROUP_WORD[gr]), () => { group = gr; swatchFor(null); lay(); }, 'grp');
    b.dataset.group = gr;
    // what the tab holds, read by the walkthrough to find a kind by a finger (a tab, a family, its row)
    b.dataset.kinds = [...families].filter(([f]) => groupOf(f) === gr).flatMap(([, ks]) => ks).join(' ');
    return [gr, b];
  }));
  const famBtn = new Map<string, HTMLButtonElement>();
  for (const [f, ks] of families) {
    const b = button('', () => { chosen = pickOf.get(f)!; swatchFor(ks.length > 1 && swatchOf !== f ? f : null); }, 'piece');
    b.dataset.family = f; b.dataset.kinds = ks.join(' ');
    if (f in SEASON_WORD) b.title = t(SEASON_WORD[f as keyof typeof SEASON_WORD]);
    if (ks.length > 1) b.classList.add('more');
    famBtn.set(f, b);
  }
  const eraser = button('🧽', () => { chosen = 'erase'; swatchFor(null); }, 'piece');
  eraser.dataset.kind = 'erase';
  // 🔄 turns the piece a quarter (the ghost shows it), ↩️ «Скасувати» takes the last change back (dim when none)
  const turnPiece = button('🔄', () => { spin = (spin + 1) % 4; if (aim) showGhost(aim); }, 'spin');
  const undoBtn = button('↩️', () => { undo(); }, 'undo');
  turnPiece.title = t('build_turn'); undoBtn.title = t('build_undo');
  const undoState = () => { undoBtn.classList.toggle('none', !history.length); };
  // the row of a family's kinds, over the bar
  const swatch = document.createElement('div'); swatch.id = 'buildSwatch'; swatch.className = 'hidden';
  let swatchOf: string | null = null;
  const swatchFor = (f: string | null) => {
    swatchOf = f;
    if (!f) { swatch.className = 'hidden'; swatch.replaceChildren(); return; }
    swatch.replaceChildren(...families.get(f)!.map((k) => {
      const b = button('', () => {
        if (o.unearned?.(k)) { tell(o.hint?.(k) ?? ''); return; }
        hush(); pickOf.set(f, k); chosen = k; swatchFor(null); lay();
      }, 'piece');
      b.dataset.kind = k; face(b, k);
      return b;
    }));
    swatch.className = '';
    numbers();
  };
  const badge = (b: HTMLElement, n: number | null, unearned = false) => {
    let el = b.querySelector('.n') as HTMLElement | null;
    if (unearned) { el?.remove(); b.classList.add('none'); return; }
    if (n === null) { el?.remove(); b.classList.remove('none'); return; }
    if (!el) { el = document.createElement('b'); el.className = 'n'; b.append(el); }
    el.textContent = String(n);
    b.classList.toggle('none', n <= 0);
  };
  /** The numbers of the gifts left: on each kind of the row, and on a family's button for the kind it puts. */
  const numbers = () => {
    for (const [f, b] of famBtn) badge(b, o.count?.(pickOf.get(f)!) ?? null);
    for (const b of swatch.querySelectorAll<HTMLElement>('[data-kind]')) badge(b, o.count?.(b.dataset.kind!) ?? null, !!o.unearned?.(b.dataset.kind!));
  };
  /** The bar laid for the group shown: its tabs, its families (each with the face of the kind it puts), the tools. */
  const lay = () => {
    for (const [f, b] of famBtn) { const k = pickOf.get(f)!; b.dataset.kind = k; face(b, k); }
    const here = [...famBtn].filter(([f]) => groupOf(f) === group).map(([, b]) => b);
    bar.replaceChildren(...shown.map((gr) => tabs.get(gr)!), ...here, eraser, turnPiece, undoBtn);
    bar.dataset.group = group;
    numbers(); mark();
  };
  const mark = () => {
    for (const [gr, b] of tabs) b.classList.toggle('sel', gr === group);
    for (const [f, b] of famBtn) b.classList.toggle('sel', chosen !== 'erase' && pickOf.get(f) === chosen);
    eraser.classList.toggle('sel', chosen === 'erase');
    for (const b of swatch.querySelectorAll<HTMLElement>('[data-kind]')) b.classList.toggle('sel', b.dataset.kind === chosen);
  };
  lay();
  undoState();
  side.append(button('✅', () => done(), 'end'), button('⬅️', () => { quarter = (quarter + 1) % 4; frame(); }), button('➡️', () => { quarter = (quarter + 3) % 4; frame(); }));
  // a kind past the field's MAX_KINDS (./grid.ts) is not put, and she is told why: a note over the plot, no voice
  const note = document.createElement('div'); note.id = 'buildNote'; note.className = 'hidden';
  let noteTimer: ReturnType<typeof setTimeout> | null = null;
  const tell = (text: string) => {
    note.textContent = text; note.className = '';
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note.className = 'hidden'; }, 3500);
  };
  // a hint is gone once she chose a kind it is not about
  const hush = () => { note.className = 'hidden'; if (noteTimer) clearTimeout(noteTimer); };
  const full = (kind: string) => {
    if (kindFits(grid, kind)) return false;
    tell(tf('build_kinds_full', { n: MAX_KINDS }));
    return true;
  };
  const may = (kind: string) => (o.canPut?.(kind) ?? true) && !full(kind);

  // ---- every cell's top on the screen (the walkthrough's levers: where to put a finger) ----
  const cells = () => {
    const out: { x: number; z: number; sx: number; sy: number; px: number }[] = [];
    for (let z = 0; z < grid.d; z++) for (let x = 0; x < grid.w; x++) {
      const c = local(x, z), y = topY(x, z);
      // where a finger finds this cell: its top's middle, or - that covered by a taller column nearer the eye (a wall's
      // top reaches over the middle of the cell behind it, the view looking down at 63°) - the first point of its top
      // that the finger's ray does meet here
      let top = project(toWorld(c.clone().setY(y)));
      for (const [a, b] of SPOTS) {
        const p = project(toWorld(c.clone().add(new THREE.Vector3(a, y, b))));
        if (!p) continue;
        const t = target(p.x, p.y);
        if (t && t.x === x && t.z === z) { top = p; break; }
      }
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
  // ... and these two for the edges: a wall, a window or a door on the side of a cell
  const putOnEdge = (e: EdgeAt, kind: string, rot: number) => {
    if (!(o.canPut?.(kind) ?? true) || !putEdge(edges, e.axis, e.i, e.j, kind, rot)) return false;
    history.push({ did: 'putEdge', e, kind }); changed(kind); undoState(); return true;
  };
  const takeEdge = (e: EdgeAt) => {
    const p = eraseEdge(edges, e.axis, e.i, e.j);
    if (!p) return false;
    history.push({ did: 'eraseEdge', e, piece: p }); changed(); undoState(); return true;
  };
  /** The last change taken back: a piece put - taken away again; a piece taken away - put back as it stood (a bed comes back empty). */
  const undo = () => {
    const h = history.pop();
    if (!h) return false;
    if (h.did === 'putEdge') { if (edgeTop(edges, h.e.axis, h.e.i, h.e.j)?.kind === h.kind) { eraseEdge(edges, h.e.axis, h.e.i, h.e.j); changed(); } }
    else if (h.did === 'eraseEdge') { if (putEdge(edges, h.e.axis, h.e.i, h.e.j, h.piece.kind, h.piece.rot)) changed(); }
    else if (h.did === 'put') { const c = grid.cols[h.x + h.z * grid.w]; if (c.at(-1)?.kind === h.kind) { c.pop(); changed(); o.onErased?.(h.x, h.z, h.kind); } }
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
  /**
   * What a finger at a target does: a piece of a house (a wall, a window, a door) - onto the edge of the cell's nearest
   * side; any other - onto the cell's column; the eraser - the top of that edge if one stands there, else of the cell
   * (walls put in cells before the edges came are cells' still).
   */
  const apply = (t: Target) => {
    const e = edgeOfTarget(t);
    if (chosen === 'erase') { if (!(e && edgeTop(edges, e.axis, e.i, e.j) && takeEdge(e))) takeAway(t.x, t.z); }
    else if (e && onEdge(chosen)) putOnEdge(e, chosen, turnOf());
    else putAt(t.x, t.z, chosen, turnOf());
  };
  /** The turn a piece is put with (its own, 🔄). */
  const turnOf = () => spin;

  // ---- the ghost: the chosen piece, half seen, where it will stand while the finger is down (the eraser: the top
  // piece it would take, reddened); let go on a cell - put, past the edge - nothing (Б1) ----
  const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: GHOST_OPACITY, depthWrite: false, roughness: 0.9 });
  // a piece of the model of the yard (./yard.ts): its atlas, no colours by vertex
  const ghostYard = new THREE.MeshStandardMaterial({ map: modelTexture(), transparent: true, opacity: GHOST_OPACITY, depthWrite: false, roughness: 0.9 });
  let ghost: THREE.Mesh | null = null, ghostKey = '';
  const showGhost = (t: Target | null) => {
    const e = t ? edgeOfTarget(t) : null, onE = !!e && (chosen === 'erase' ? !!edgeTop(edges, e.axis, e.i, e.j) : onEdge(chosen));
    const kind = !t ? null : chosen === 'erase' ? (onE ? edgeTop(edges, e!.axis, e!.i, e!.j)!.kind : grid.cols[t.x + t.z * grid.w].at(-1)?.kind ?? null) : chosen;
    const shape = kind ? shapeOf(kind) : null;
    if (!t || !shape || (chosen !== 'erase' && !(onE ? (o.canPut?.(chosen) ?? true) : may(chosen)))) { if (ghost) ghost.visible = false; return; }
    if (ghostKey !== shape) {
      if (ghost) { o.view.group.remove(ghost); ghost.geometry.dispose(); }
      ghost = new THREE.Mesh(shapeGeometry(shape).body, isModelShape(shape) ? ghostYard : ghostMat); ghost.name = 'build-ghost'; ghost.renderOrder = 2; ghostKey = shape;
      o.view.group.add(ghost);
    }
    const erasing = chosen === 'erase';
    if (onE) {
      // on an edge: placed as the view draws it (./render.ts edgeMatrix), a floor of a metre up its column
      const f = edgeAt(edges, e!.axis, e!.i, e!.j)!.length - (erasing ? 1 : 0);
      ghost!.matrixAutoUpdate = false;
      edgeMatrix(edges, e!.axis, e!.i, e!.j, f, ghost!.matrix, kind!);
      if (erasing) ghost!.matrix.elements[13] += 0.02;
    } else {
      const top = grid.cols[t.x + t.z * grid.w];
      const y = erasing ? top.slice(0, -1).reduce((s, p) => s + tallOf(p.kind), 0) : topY(t.x, t.z);
      ghost!.matrixAutoUpdate = true;
      ghost!.position.set(t.x - grid.w / 2 + 0.5, y + (erasing ? 0.02 : 0), t.z - grid.d / 2 + 0.5);
      ghost!.rotation.set(0, ((erasing ? top.at(-1)!.rot : turnOf()) * Math.PI) / 2, 0);
      ghost!.scale.set(1, 1, 1);
    }
    ghostMat.color.set(erasing ? GHOST_ERASE : '#ffffff'); ghostYard.color.set(erasing ? GHOST_ERASE : '#ffffff');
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

  const placed0 = allCounts();
  let end: BuildEnd | null = null;
  const handle: BuildHandle = {
    grid,
    put: (x, z, kind, rot = 0) => putAt(x, z, kind, rot),
    edges,
    putEdge: (axis, i, j, kind, rot = 0) => putOnEdge({ axis, i, j }, kind, rot),
    eraseEdge: (axis, i, j) => takeEdge({ axis, i, j }),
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
    // the roofs hidden while she builds - from above they would cover the very walls she puts - and the outline of each
    // roof to come shown in their place (./render.ts building, Б2)
    o.view.building(true);
    // she stands at the plot's near edge, facing it
    const near = toWorld(local((grid.w - 1) / 2, -1.2));
    g.hero.root.position.set(near.x, g.groundY(near.x, near.z), near.z);
    g.hero.heading = o.yaw;
    g.scene.add(gridLines);
    // the cat's bubble is out of sight while she builds (it hung over the plot, «З поверненням!…», the frames of
    // 2026-12-09), and the caption of the day's star with it (body.building, src/style.css); only a word of the building -
    // a line begun within WORD_AFTER_MS of a piece put or taken - comes back in it (the lead's words (а) and of
    // 2026-12-09 ≈14:xx: what is not of the building waits for ✅; the cards the game raises itself wait anyway - the
    // building holds the controls, so the screen is never calm)
    const words = document.getElementById('bubbleText');
    coverBubble('build', true); document.body.classList.add('building');
    const told = words ? new MutationObserver(() => { coverBubble('build', performance.now() > wordUntil); }) : null;
    if (words) told!.observe(words, { childList: true, characterData: true, subtree: true });
    document.body.append(bar, swatch, side, note);
    frame();      // after the bar and the buttons are on the page: the free box is measured round them
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
    addEventListener('resize', frame);
    await new Promise<void>((ok) => { done = ok; });
    canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel);
    if (ghost) { o.view.group.remove(ghost); ghost.geometry.dispose(); }
    ghostMat.dispose(); ghostYard.dispose();
    removeEventListener('resize', frame);
    bar.remove(); swatch.remove(); side.remove(); note.remove(); if (noteTimer) clearTimeout(noteTimer);
    told?.disconnect(); coverBubble('build', false); document.body.classList.remove('building');
    g.scene.remove(gridLines); gridGeo.dispose(); (gridLines.material as THREE.Material).dispose();
    o.view.building(false);
    g.camTask = null;
    if (camera.fov !== fov0) { camera.fov = fov0; camera.updateProjectionMatrix(); }
    const exit = o.exit ?? toWorld(local((grid.w - 1) / 2, -1.6));
    g.hero.root.position.set(exit.x, g.groundY(exit.x, exit.z), exit.z);
    // she faces the plot, the camera behind her: on a phone the camera does not turn after her by itself, and the view
    // turned round the plot would look at her through the house (the testing plot, 2026-12-06)
    g.hero.heading = Math.atan2(o.origin.x - exit.x, o.origin.z - exit.z);
    g.cam.yaw = g.hero.heading + Math.PI;
    const now = allCounts(), placed: Record<string, number> = {};
    for (const [k, n] of Object.entries(now)) if (n > (placed0[k] ?? 0)) placed[k] = n - (placed0[k] ?? 0);
    end = { placed, roof: roofsOf(grid, edges).length > 0 };
  });
  building = null;
  return end;
}

/** How tall the column of a cell is, for the walkthrough (its pieces). */
export const columnOf = (g: Grid, x: number, z: number) => heightAt(g, x, z);
