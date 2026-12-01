/**
 * The pack of the logic tasks as the installation knows it (LEARN-33). The kinds themselves - their generators, shows,
 * styles and texts - are the pack's (src/logic/), a piece of code the game brings apart from the installation
 * (./pack-load.ts). Here is only the place they are handed in to: once `joinPack` has run, a task of one of the pack's
 * types can be generated (src/game/tasks/index.ts) and shown (src/game/taskviews/panel.ts); until then `packHas` says no,
 * and nothing gives such a task (src/game/wide.ts).
 */
import type { Rng } from '../core/rng';
import { addStrings, type PartStrings } from '../ui/strings';
import { isLogicType, type LogicType } from './tasks/types';
import type { PanelCtx } from './taskviews/panel';

/** One kind as the pack hands it in: how many stages it has, its generator, its show. */
export interface PackKind {
  stages: number;
  generate(stage: number, rng: Rng): object;
  show(spec: never, c: PanelCtx): void;
}
/**
 * The texts of the pack: the form of a part's (`PartStrings`), under a name of its own - a part's module is found by
 * the words that name that type and must be added in src/main.ts (tools/parts.mjs); the pack's texts come with the pack.
 */
export type PackStrings = PartStrings;
/** The pack: its kinds (a kind not written yet is left out and is never given), its styles as text, its texts. */
export interface Pack { kinds: Partial<Record<LogicType, PackKind>>; css: string; strings: PackStrings }

const kinds = new Map<string, PackKind>();
let joined = false;

/** Whether tasks of `type` can be given now: the pack is here and has the kind. */
export const packHas = (type: string): boolean => kinds.has(type);
/** How many stages the kind has; 0 while it cannot be given. */
export const packStages = (type: string): number => kinds.get(type)?.stages ?? 0;

/**
 * The pack hands itself in: its kinds, its styles (one <style> in the page), its texts (the shared table). A second
 * call changes nothing. Returns what takes the kinds back - for the tests; the game never does.
 */
export function joinPack(pack: Pack): () => void {
  if (!joined) {
    joined = true;
    addStrings(pack.strings, false);
    if (typeof document !== 'undefined' && pack.css) { const s = document.createElement('style'); s.id = 'pack-logic'; s.textContent = pack.css; document.head.appendChild(s); }
  }
  for (const [type, kind] of Object.entries(pack.kinds)) if (isLogicType(type) && kind) kinds.set(type, kind);
  return () => { kinds.clear(); };
}

/**
 * The stage of the next task of a kind, set by whoever gives it (src/game/wide.ts reads it off the save) right before
 * the task is asked for: a task of the pack goes through the planner as any task, with the level of its skill, and the
 * level says nothing of the kind's own stage. Used once. With none set (the debug door `__game.task(type, n)`), the
 * level asked for is the stage.
 */
let aimed: { type: string; stage: number } | null = null;
export function aimStage(type: string, stage: number) { aimed = { type, stage }; }

/** The description of a task of a type of the pack, as `generate` of src/game/tasks/index.ts gives it. */
export function packGenerate(type: string, level: number, rng: Rng): object {
  const kind = kinds.get(type);
  if (!kind) throw new Error(`no task of the type "${type}": the pack of the logic tasks is not here`);
  const stage = aimed?.type === type ? aimed.stage : level;
  aimed = null;
  const spec = kind.generate(stage, rng) as { stage: number };
  // the level of a task of the pack is its stage
  return { ...spec, level: spec.stage };
}
/** The show of a type of the pack; undefined while it cannot be given. */
export const packShow = (type: string) => kinds.get(type)?.show as ((spec: object, c: PanelCtx) => void) | undefined;
