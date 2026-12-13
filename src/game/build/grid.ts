/**
 * The plot of «Моя галявина» (PLAY-64, season 3, part B): its cells and their columns, and the building as the save
 * keeps it. Pure - no three.js, no game: the world of the place (WORLD-29) reads it as it enters, the building mode
 * (./mode.ts) changes it, the walkthrough checks it.
 *
 * A plot is `w` x `d` cells of one metre; a cell holds a column of pieces from the ground up, `h` at most. A tap puts the
 * chosen piece on top of its column, the eraser takes the top one away (no choice of a floor: the turn of the view does
 * for a piece behind a wall). A piece is a kind (`wall`, `wall_blue`, `door`, …: its colour is part of its id) and a turn
 * of a quarter (0-3).
 *
 * In the save (the agreement of 2026-12-06 with the place's part): `worlds.<id>.build = { v: 1, w, d, h, kinds, cells }`
 * - `kinds` the ids used, `cells` two characters a cell and floor, x first, then z, then the floor: the index of its kind
 * in `kinds` (`0-9`, `a-z`, `A-Z`: 62 kinds; `.` - empty) and its turn (`0-3`). The capitals came with the worlds' shapes
 * (2026-12-07: 51 kinds by then, over the 36 of `0-9a-z`), in the same version: a reader of 36 digits reads such a field
 * as a plot without the pieces of the kinds past the 36th (a digit it does not know is a piece gone, not a damaged field).
 * A plot of 8x8x3 is 384 characters. A field of a later
 * version is neither read nor written (the building does not open over it); a damaged one reads as an empty plot, its
 * text kept beside it (`build_damaged`), as the save keeps a damaged save.
 */

/** The version of the field this code reads and writes. */
export const BUILD_VERSION = 1;
/** The characters of the index of a kind: 62 kinds at most on one plot. */
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const MAX_KINDS = DIGITS.length;
/** The kinds standing on the plot, each once. */
export const kindsOf = (g: Grid): string[] => [...new Set(g.cols.flatMap((c) => c.map((p) => p.kind)))];
/** Whether a piece of `kind` may be put so that the field can still name every kind: it stands already, or there is room. */
export const kindFits = (g: Grid, kind: string): boolean => g.cols.some((c) => c.some((p) => p.kind === kind)) || kindsOf(g).length < MAX_KINDS;

export interface Piece { kind: string; rot: 0 | 1 | 2 | 3 }
export interface Grid {
  readonly w: number; readonly d: number; readonly h: number;
  /** The columns, `x + z * w`: the pieces from the ground up. */
  readonly cols: Piece[][];
}
/** The building as the save keeps it. */
export interface BuildField { v: number; w: number; d: number; h: number; kinds: string[]; cells: string }

export function emptyGrid(w: number, d: number, h: number): Grid {
  return { w, d, h, cols: Array.from({ length: w * d }, () => []) };
}

const at = (g: Grid, x: number, z: number) => (Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < g.w && z < g.d ? g.cols[x + z * g.w] : null);

/** How many pieces stand in the cell (0 - empty; -1 - not a cell of the plot). */
export const heightAt = (g: Grid, x: number, z: number) => at(g, x, z)?.length ?? -1;

/** The piece on top of the cell, or null. */
export const topAt = (g: Grid, x: number, z: number): Piece | null => at(g, x, z)?.at(-1) ?? null;

/** A garden bed (the customer's «грядки - да», 2026-12-06): flat, on the ground only, nothing put on it. */
export const BED = 'bed';
export const isBed = (kind: string) => kind === BED || kind.startsWith(`${BED}_`);
/** A domino (./domino.ts): stands on the ground, nothing on it - it falls. */
const isDominoKind = (kind: string) => kind === 'domino';

/**
 * Puts a piece on top of the cell's column: false - not a cell of the plot, the column full, a bed under it (nothing
 * grows a wall), or a bed asked over anything (a bed lies on the ground); the same for a domino (it stands on the ground
 * and falls).
 */
export function put(g: Grid, x: number, z: number, kind: string, rot = 0): boolean {
  const c = at(g, x, z);
  if (!c || c.length >= g.h || !kind) return false;
  if ((c.length && isBed(c[c.length - 1].kind)) || (isBed(kind) && c.length)) return false;
  // a domino on the ground only, and nothing put on one
  if ((c.length && isDominoKind(c[c.length - 1].kind)) || (isDominoKind(kind) && c.length)) return false;
  c.push({ kind, rot: (((rot % 4) + 4) % 4) as Piece['rot'] });
  return true;
}

/** Takes the top piece of the cell away: the piece taken, or null (empty, or not a cell of the plot). */
export function erase(g: Grid, x: number, z: number): Piece | null {
  return at(g, x, z)?.pop() ?? null;
}

/** Every piece with its place, for the drawing and the circles (./render.ts, ./collide.ts). */
export function pieces(g: Grid): { x: number; z: number; f: number; piece: Piece }[] {
  const out: { x: number; z: number; f: number; piece: Piece }[] = [];
  g.cols.forEach((col, i) => col.forEach((piece, f) => out.push({ x: i % g.w, z: Math.floor(i / g.w), f, piece })));
  return out;
}

/** How many pieces of each kind stand on the plot (the place's rewards and the cat's words: `onPlaced`). */
export function counts(g: Grid): Record<string, number> {
  const n: Record<string, number> = {};
  for (const col of g.cols) for (const p of col) n[p.kind] = (n[p.kind] ?? 0) + 1;
  return n;
}

/**
 * The field of the save for a plot: only the kinds in use, in their first order (a kind put and taken away takes no
 * place of the 62); null when the plot uses more kinds than the field can name (the building does not let it: `kindFits`).
 */
export function writeBuild(g: Grid): BuildField | null {
  const kinds: string[] = [];
  for (const col of g.cols) for (const p of col) if (!kinds.includes(p.kind)) kinds.push(p.kind);
  if (kinds.length > MAX_KINDS) return null;
  let cells = '';
  for (let f = 0; f < g.h; f++) for (let z = 0; z < g.d; z++) for (let x = 0; x < g.w; x++) {
    const p = g.cols[x + z * g.w][f];
    cells += p ? DIGITS[kinds.indexOf(p.kind)] + p.rot : '.0';
  }
  return { v: BUILD_VERSION, w: g.w, d: g.d, h: g.h, kinds, cells };
}

/**
 * What the save holds for the plot: `ok` - the plot as stored; `none` - no field yet (an empty plot of the size asked);
 * `newer` - a field of a later version (not read: the building must not open over it, nor anything write it);
 * `damaged` - a field this version should read and cannot (an empty plot; the field kept aside by the caller).
 * A piece floating over an empty cell falls onto what is under it; a piece of a kind the field does not name is gone.
 */
export type BuildRead = { state: 'ok' | 'none' | 'damaged'; grid: Grid } | { state: 'newer'; grid: null };

export function readBuild(field: unknown, size: { w: number; d: number; h: number }): BuildRead {
  if (field === undefined || field === null) return { state: 'none', grid: emptyGrid(size.w, size.d, size.h) };
  const damaged = (): BuildRead => ({ state: 'damaged', grid: emptyGrid(size.w, size.d, size.h) });
  if (typeof field !== 'object' || Array.isArray(field)) return damaged();
  const f = field as Partial<BuildField>;
  if (typeof f.v === 'number' && f.v > BUILD_VERSION) return { state: 'newer', grid: null };
  const dim = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 && (n as number) <= 32 ? (n as number) : 0);
  const w = dim(f.w), d = dim(f.d), h = dim(f.h);
  if (f.v !== BUILD_VERSION || !w || !d || !h || !Array.isArray(f.kinds) || typeof f.cells !== 'string' || f.cells.length !== w * d * h * 2) return damaged();
  const kinds = f.kinds.map((k) => (typeof k === 'string' && k !== '' ? k : null));
  const g = emptyGrid(w, d, h);
  for (let fl = 0; fl < h; fl++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    const i = ((fl * d + z) * w + x) * 2, k = f.cells[i], r = f.cells[i + 1];
    if (k === '.') continue;
    const kind = kinds[DIGITS.indexOf(k)];
    if (!kind || !/^[0-3]$/.test(r)) continue;
    g.cols[x + z * w].push({ kind, rot: Number(r) as Piece['rot'] });
  }
  return { state: 'ok', grid: g };
}

/**
 * The plot of a world's state (`g.ws`, a save's `worlds.<id>`): read as above; a damaged field is kept aside as
 * `build_damaged` (its text) - once, a later damage does not write over the first.
 */
export function loadBuild(ws: Record<string, unknown>, size: { w: number; d: number; h: number }): BuildRead {
  const r = readBuild(ws.build, size);
  if (r.state === 'damaged' && ws.build_damaged === undefined) { try { ws.build_damaged = JSON.stringify(ws.build); } catch { ws.build_damaged = String(ws.build); } }
  return r;
}

/** Writes the plot into the world's state: false - not written (a field of a later version stands there, or too many kinds). */
export function storeBuild(ws: Record<string, unknown>, g: Grid): boolean {
  const old = ws.build as Partial<BuildField> | undefined;
  if (old && typeof old === 'object' && typeof old.v === 'number' && old.v > BUILD_VERSION) return false;
  const field = writeBuild(g);
  if (!field) return false;
  ws.build = field;
  return true;
}
