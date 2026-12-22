/**
 * What she changed in a world and it keeps (PLAY-46; the customer's word of 2026-12-03 «по рекомендации», the episodes
 * of the worlds): Imbir's sign, later a flower bed, a drawing... - `ws.marks` of the world's part of the save
 * (src/core/save.ts WorldState.marks). By the thing's name in its world: `v` what it is now, `day` the day it became so,
 * `told` its resident has remarked it since. Mended where read: a damaged entry reads as none and is left as it is
 * until written over; the others, known or not, are kept.
 */
import type { WorldState } from '../core/save';

export interface Mark { v: string; day: string; told?: true }

const ok = (m: unknown): m is Mark => typeof m === 'object' && m !== null
  && typeof (m as Mark).v === 'string' && (m as Mark).v !== '' && typeof (m as Mark).day === 'string';
const bag = (ws: Partial<WorldState>): Record<string, unknown> | null =>
  (typeof ws.marks === 'object' && ws.marks !== null && !Array.isArray(ws.marks) ? ws.marks as Record<string, unknown> : null);

/** The mark `key` of the world, null - none (or a damaged one). */
export function markOf(ws: Partial<WorldState>, key: string): Mark | null {
  const m = bag(ws)?.[key];
  return ok(m) ? m : null;
}

/** Every sound mark of the world, by its key (the book's page of what changed). */
export function marksOf(ws: Partial<WorldState>): Record<string, Mark> {
  const out: Record<string, Mark> = {};
  for (const [k, m] of Object.entries(bag(ws) ?? {})) if (ok(m)) out[k] = m;
  return out;
}

/**
 * The thing `key` is now `v`, since `day`: true if that is a change (then not remarked yet). The same `v` again changes
 * nothing - neither its day nor whether it was remarked.
 */
export function setMark(ws: WorldState, key: string, v: string, day: string): boolean {
  if (markOf(ws, key)?.v === v) return false;
  const b = bag(ws) ?? {};
  b[key] = { v, day };
  ws.marks = b as Record<string, Mark>;
  return true;
}

/**
 * The thing `key` is `v` again on `day` (an errand done once more): the day moves on even for the same `v`, whether it
 * was remarked is kept. True if anything was written.
 */
export function stampMark(ws: WorldState, key: string, v: string, day: string): boolean {
  const m = markOf(ws, key);
  if (m && m.v === v) {
    if (m.day === day) return false;
    m.day = day;
    return true;
  }
  return setMark(ws, key, v, day);
}

/** Its resident has remarked the mark `key` (nothing if there is none). */
export function markTold(ws: WorldState, key: string): void {
  const m = markOf(ws, key);
  if (m) m.told = true;
}
