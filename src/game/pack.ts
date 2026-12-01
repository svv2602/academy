/**
 * The pack of the logic tasks as the installation knows it (LEARN-33). The kinds themselves - their generators, shows,
 * styles and texts - are the pack's (src/logic/), a piece of code the game brings apart from the installation
 * (./pack-load.ts). Here is only the place they are handed in to: once `joinPack` has run, a task of one of the pack's
 * types can be generated (src/game/tasks/index.ts) and shown (src/game/taskviews/panel.ts); until then `packHas` says no,
 * and nothing gives such a task (src/game/wide.ts).
 */
import type { Rng } from '../core/rng';
import { packClips } from '../core/voice';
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
/**
 * The pack: its kinds (a kind not written yet is left out and is never given), its styles as text, its texts, and the
 * names of its recorded clips (src/logic/clips.json, written by tools/gen_voice.py; the clips lie in voice/<id>/, `id`
 * being the id of its texts, and come with the pack).
 */
export interface Pack {
  kinds: Partial<Record<LogicType, PackKind>>; css: string; strings: PackStrings; clips: readonly string[];
  /**
   * The lines she reads off the bubble: a spoken line of the pack -> the lines it is said in the place of (the
   * customer's word of 2026-12-01: one «Прочитай та виконай завдання» for every question). See `packReads`.
   */
  read: Readonly<Record<string, readonly string[]>>;
}

const kinds = new Map<string, PackKind>();
const readBy = new Map<string, string>();
/**
 * The line the cat says in the place of line `key` of the pack, which she reads herself: the bubble shows `key`, the
 * voice says this one (src/game/context.ts `hooksFor`). Undefined for every line that is said as it is.
 */
export const packReads = (key: string): string | undefined => readBy.get(key);
let joined = false;

/** Whether tasks of `type` can be given now: the pack is here and has the kind. */
export const packHas = (type: string): boolean => kinds.has(type);
/** How many stages the kind has; 0 while it cannot be given. */
export const packStages = (type: string): number => kinds.get(type)?.stages ?? 0;

/**
 * The pack hands itself in: its kinds, its styles (one <style> in the page), its texts (the shared table), the list
 * of its clips (the voice). A second call changes nothing. Returns what takes the kinds back - for the tests; the game
 * never does.
 */
export function joinPack(pack: Pack): () => void {
  if (!joined) {
    joined = true;
    addStrings(pack.strings, false);
    packClips(pack.strings.id, pack.clips);
    for (const [said, lines] of Object.entries(pack.read)) for (const k of lines) readBy.set(k, said);
    if (typeof document !== 'undefined' && pack.css) { const s = document.createElement('style'); s.id = 'pack-logic'; s.textContent = pack.css; document.head.appendChild(s); }
  }
  for (const [type, kind] of Object.entries(pack.kinds)) if (isLogicType(type) && kind) kinds.set(type, kind);
  return () => { kinds.clear(); };
}

/**
 * Where the stage of a kind is read from: the game names it once (src/main.ts: the save, src/game/skills.ts `stageOf`).
 * A task of the pack goes through the planner as any task, with the level of its skill - and that level says nothing of
 * the kind's own stage, so the stage is asked for here. With no source (the tests) the level asked for is the stage.
 */
let source: ((type: string) => number) | null = null;
export function stagesFrom(fn: ((type: string) => number) | null) { source = fn; }

/**
 * The next task of `type` is of the very stage asked for as its level, whatever the save says: `runTask` of the panel
 * (src/game/taskviews/panel.ts - the debug door `__game.task(type, n)`) says so right before it asks for the task.
 */
let asked: string | null = null;
export function stageAsAsked(type: string) { asked = kinds.has(type) ? type : null; }

/** The description of a task of a type of the pack, as `generate` of src/game/tasks/index.ts gives it. */
export function packGenerate(type: string, level: number, rng: Rng): object {
  const kind = kinds.get(type);
  if (!kind) throw new Error(`no task of the type "${type}": the pack of the logic tasks is not here`);
  const exact = asked === type;
  asked = null;
  const spec = kind.generate(exact || !source ? level : source(type), rng) as { stage: number };
  // the level of a task of the pack is its stage
  return { ...spec, level: spec.stage };
}
/** The show of a type of the pack; undefined while it cannot be given. */
export const packShow = (type: string) => kinds.get(type)?.show as ((spec: object, c: PanelCtx) => void) | undefined;
