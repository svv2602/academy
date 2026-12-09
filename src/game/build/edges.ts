/**
 * The walls on the edges of the cells (the customer 2026-12-09 11:31: «по стенам - первый вариант»): a wall, a window or a
 * door may stand on the line between two cells, not in a cell - a room of four cells keeps all four for her bed and table.
 * Pure - no three.js, no game. The walls in the cells stay what they were (./grid.ts): a house built before keeps its
 * look.
 *
 * In the save - a field of its own beside the building, `worlds.<id>.edges = { v: 1, w, d, h, kinds, x, z }` (the lead's
 * choice (Б) of 2026-12-09): `build` stays at version 1, so a game of an earlier version (a rollback of main) reads the
 * plot as before and only does not see the walls on the edges - it keeps the field as it is (an unknown field of a world
 * is kept, ../../core/save.ts) and writes `build` alone. Nothing is moved: there is no old field to move from.
 * - `x`: the edges on the lines x = 0..w (each runs along z over one cell): two characters an edge and floor, the line
 *   first, then the cell along it, then the floor - the index of the kind in `kinds` (`0-9a-zA-Z`; `.` - none) and a turn
 *   (`0-3`: which way a door opens); (w + 1) · d · h pairs.
 * - `z`: the edges on the lines z = 0..d, each over one cell along x; (d + 1) · w · h pairs.
 * A plot of 8 × 8 × 3 is 432 + 432 characters. A field of a later version is neither read nor written (the edges are
 * not built over it); a damaged one reads as no edges, its text kept beside it (`edges_damaged`), once.
 */
import type { Piece } from './grid';
import { roleOf } from './pieces';

/** The version of the field this code reads and writes. */
export const EDGES_VERSION = 1;
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const MAX_EDGE_KINDS = DIGITS.length;

/**
 * Which line an edge is on: `x` - the line x = i (between the cells i - 1 and i), over the cell j along z; `z` - the line
 * z = i, over the cell j along x.
 */
export type Axis = 'x' | 'z';
export interface Edges {
  readonly w: number; readonly d: number; readonly h: number;
  /** The columns of the edges on the lines x = i: `i + j * (w + 1)`, j the cell along z. */
  readonly x: Piece[][];
  /** The columns of the edges on the lines z = i: `j + i * w`, j the cell along x. */
  readonly z: Piece[][];
}
/** The edges as the save keeps them. */
export interface EdgesField { v: number; w: number; d: number; h: number; kinds: string[]; x: string; z: string }

/** The kinds that may stand on an edge: those of a house - a wall of any colour or world, a window, a door (./roof.ts HOUSE). */
export const EDGE_ROLES = ['wall', 'door'];
export const onEdge = (kind: string) => EDGE_ROLES.includes(roleOf(kind));

export function emptyEdges(w: number, d: number, h: number): Edges {
  return { w, d, h, x: Array.from({ length: (w + 1) * d }, () => []), z: Array.from({ length: w * (d + 1) }, () => []) };
}

/** The column of an edge, or null: not an edge of the plot. */
export function edgeAt(e: Edges, axis: Axis, i: number, j: number): Piece[] | null {
  if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0) return null;
  if (axis === 'x') return i <= e.w && j < e.d ? e.x[i + j * (e.w + 1)] : null;
  return i <= e.d && j < e.w ? e.z[j + i * e.w] : null;
}

/** The piece on top of an edge, or null. */
export const edgeTop = (e: Edges, axis: Axis, i: number, j: number): Piece | null => edgeAt(e, axis, i, j)?.at(-1) ?? null;

/** Puts a wall, a window or a door on top of an edge's column: false - not an edge, the column full, not a kind of an edge. */
export function putEdge(e: Edges, axis: Axis, i: number, j: number, kind: string, rot = 0): boolean {
  const c = edgeAt(e, axis, i, j);
  if (!c || c.length >= e.h || !kind || !onEdge(kind)) return false;
  c.push({ kind, rot: (((rot % 4) + 4) % 4) as Piece['rot'] });
  return true;
}

/** Takes the top piece of an edge away: the piece, or null. */
export const eraseEdge = (e: Edges, axis: Axis, i: number, j: number): Piece | null => edgeAt(e, axis, i, j)?.pop() ?? null;

/** Every piece on the edges with its place (the drawing, the circles, the roofs). */
export function edgePieces(e: Edges): { axis: Axis; i: number; j: number; f: number; piece: Piece }[] {
  const out: { axis: Axis; i: number; j: number; f: number; piece: Piece }[] = [];
  e.x.forEach((col, n) => col.forEach((piece, f) => out.push({ axis: 'x', i: n % (e.w + 1), j: Math.floor(n / (e.w + 1)), f, piece })));
  e.z.forEach((col, n) => col.forEach((piece, f) => out.push({ axis: 'z', i: Math.floor(n / e.w), j: n % e.w, f, piece })));
  return out;
}

/** How many pieces of each kind stand on the edges (counted with the cells' `counts`, ./grid.ts: what she put). */
export function edgeCounts(e: Edges): Record<string, number> {
  const n: Record<string, number> = {};
  for (const col of [...e.x, ...e.z]) for (const p of col) n[p.kind] = (n[p.kind] ?? 0) + 1;
  return n;
}

/**
 * Where an edge stands in the plot's own space (its middle at 0, one metre a cell): the middle of its line over its
 * cell, and its turn - an edge of the line x runs along z (a quarter turn), of the line z along x (none).
 */
export function edgePlace(e: Pick<Edges, 'w' | 'd'>, axis: Axis, i: number, j: number): { x: number; z: number; yaw: number } {
  return axis === 'x' ? { x: i - e.w / 2, z: j + 0.5 - e.d / 2, yaw: Math.PI / 2 } : { x: j + 0.5 - e.w / 2, z: i - e.d / 2, yaw: 0 };
}

/** Whether a house's piece stands on the edge (a wall, a window or a door): it closes a room (./roof.ts). */
export const edgeClosed = (e: Edges | null | undefined, axis: Axis, i: number, j: number) => !!e && (edgeAt(e, axis, i, j)?.length ?? 0) > 0;

/** The field of the save: only the kinds in use, in their first order; null when more kinds than the field can name. */
export function writeEdges(e: Edges): EdgesField | null {
  const kinds: string[] = [];
  for (const col of [...e.x, ...e.z]) for (const p of col) if (!kinds.includes(p.kind)) kinds.push(p.kind);
  if (kinds.length > MAX_EDGE_KINDS) return null;
  const code = (cols: Piece[][], lines: number, along: number, index: (i: number, j: number) => number) => {
    let s = '';
    for (let f = 0; f < e.h; f++) for (let j = 0; j < along; j++) for (let i = 0; i < lines; i++) {
      const p = cols[index(i, j)][f];
      s += p ? DIGITS[kinds.indexOf(p.kind)] + p.rot : '.0';
    }
    return s;
  };
  return {
    v: EDGES_VERSION, w: e.w, d: e.d, h: e.h, kinds,
    x: code(e.x, e.w + 1, e.d, (i, j) => i + j * (e.w + 1)),
    z: code(e.z, e.d + 1, e.w, (i, j) => j + i * e.w),
  };
}

/**
 * What the save holds for the edges: `ok` - as stored; `none` - no field yet; `newer` - a field of a later version (not
 * read, the edges not built over it, nothing writes it); `damaged` - a field this version should read and cannot (no
 * edges; the caller keeps the field aside). A piece of a kind the field does not name, or no kind of an edge, is gone; a
 * piece floating over an empty floor falls onto what is under it.
 */
export type EdgesRead = { state: 'ok' | 'none' | 'damaged'; edges: Edges } | { state: 'newer'; edges: null };

export function readEdges(field: unknown, size: { w: number; d: number; h: number }): EdgesRead {
  if (field === undefined || field === null) return { state: 'none', edges: emptyEdges(size.w, size.d, size.h) };
  const damaged = (): EdgesRead => ({ state: 'damaged', edges: emptyEdges(size.w, size.d, size.h) });
  if (typeof field !== 'object' || Array.isArray(field)) return damaged();
  const f = field as Partial<EdgesField>;
  if (typeof f.v === 'number' && f.v > EDGES_VERSION) return { state: 'newer', edges: null };
  const dim = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 && (n as number) <= 32 ? (n as number) : 0);
  const w = dim(f.w), d = dim(f.d), h = dim(f.h);
  if (f.v !== EDGES_VERSION || !w || !d || !h || !Array.isArray(f.kinds) || typeof f.x !== 'string' || typeof f.z !== 'string'
    || f.x.length !== (w + 1) * d * h * 2 || f.z.length !== (d + 1) * w * h * 2) return damaged();
  const kinds = f.kinds.map((k) => (typeof k === 'string' && k !== '' ? k : null));
  const e = emptyEdges(w, d, h);
  const decode = (s: string, cols: Piece[][], lines: number, along: number, index: (i: number, j: number) => number) => {
    let n = 0;
    for (let fl = 0; fl < h; fl++) for (let j = 0; j < along; j++) for (let i = 0; i < lines; i++, n += 2) {
      const k = s[n], r = s[n + 1];
      if (k === '.') continue;
      const kind = kinds[DIGITS.indexOf(k)];
      if (!kind || !onEdge(kind) || !/^[0-3]$/.test(r)) continue;
      cols[index(i, j)].push({ kind, rot: Number(r) as Piece['rot'] });
    }
  };
  decode(f.x, e.x, w + 1, d, (i, j) => i + j * (w + 1));
  decode(f.z, e.z, d + 1, w, (i, j) => j + i * w);
  return { state: 'ok', edges: e };
}

/**
 * The edges of a world's state (`g.ws`, a save's `worlds.<id>`): read as above; a damaged field is kept aside as
 * `edges_damaged` (its text) - once, a later damage does not write over the first.
 */
export function loadEdges(ws: Record<string, unknown>, size: { w: number; d: number; h: number }): EdgesRead {
  const r = readEdges(ws.edges, size);
  if (r.state === 'damaged' && ws.edges_damaged === undefined) { try { ws.edges_damaged = JSON.stringify(ws.edges); } catch { ws.edges_damaged = String(ws.edges); } }
  return r;
}

/**
 * Writes the edges into the world's state: false - not written (a field of a later version stands there, or too many
 * kinds). What else the old field held (a key a later code of the same version put there) is kept.
 */
export function storeEdges(ws: Record<string, unknown>, e: Edges): boolean {
  const old = ws.edges as Partial<EdgesField> | undefined;
  if (old && typeof old === 'object' && typeof old.v === 'number' && old.v > EDGES_VERSION) return false;
  const field = writeEdges(e);
  if (!field) return false;
  const kept = old && typeof old === 'object' && !Array.isArray(old) && old.v === EDGES_VERSION ? old : {};
  ws.edges = { ...kept, ...field };
  return true;
}
