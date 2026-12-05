import type { Save, WorldState } from '../core/save';
import { markOf, setMark } from './marks';

/**
 * The Great Tree in bloom (WORLD-06, the final chapter at the Tree; the customer's word of 2026-12-05): once all five
 * artifacts are back and the chapter was played to its end, the hub's part of the save keeps it - its mark `tree:
 * bloomed` (./marks.ts: the day it bloomed, the tile of the book's page of what changed, ./changes.ts) and its flag
 * `bloomed` (the same thing, for a reader that knows no marks). No new version of the save: a world's flags and marks
 * take new keys, an old save reads without them.
 *
 * Read by the hub (the fifth look of its Tree, src/worlds/hub/tree-look.ts `treeStage`; the chapter is due while it is
 * not there) and by the achievement «Дерево розквітло» (./achievements.ts) - so here, in the game, not in the hub's folder.
 */

/** The hub's id in `save.worlds` (src/worlds/hub/index.ts: the registry's id). */
export const HUB = 'hub';
/** The hub's mark (./marks.ts) and its value; the hub's flag. */
export const BLOOM_MARK = 'tree', BLOOMED = 'bloomed', BLOOM_FLAG = 'bloomed';

/** Whether the Tree has bloomed in this part of the save (its mark or its flag; read only, nothing created). */
export function bloomedIn(ws: Partial<WorldState> | undefined | null): boolean {
  if (!ws) return false;
  return markOf(ws, BLOOM_MARK)?.v === BLOOMED || ws.flags?.[BLOOM_FLAG] === true;
}

/** Whether the Tree has bloomed in this save (the hub's part, read without creating it). */
export function bloomed(save: Pick<Save, 'worlds'>): boolean {
  const w = (save.worlds as Record<string, unknown>)[HUB];
  return typeof w === 'object' && w !== null && bloomedIn(w as Partial<WorldState>);
}

/** The chapter played to its end: the hub's mark and flag. Returns whether anything changed (to persist). */
export function markBloomed(ws: WorldState, day: string): boolean {
  const flag = ws.flags[BLOOM_FLAG] !== true;
  ws.flags[BLOOM_FLAG] = true;
  return setMark(ws, BLOOM_MARK, BLOOMED, day) || flag;
}
