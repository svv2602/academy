/**
 * Pip's request in a world (step 2, part G2; idea/proposal/season2-step2-plan-2026-11-27, layout §2; step 3, part B, plan
 * §2): a tap on him while the piece of his map this world keeps is not found yet. He says "Look, look!", then four tasks
 * in a row, in the order of the world (REQUESTS): in the worlds 1-2 "listen and touch" (en_tap), a note to read (note),
 * his command she walks to by herself (en_go, ./worldtasks/en-go.ts) and counting in English (en_count); the worlds 3-5
 * read and give otherwise (the menu board, the things for him, the sky's signpost). Each is a step as a resident's step is
 * (./dialogue.ts): its level from its skill, recorded to its skill, 3 stars when solved, and his "Yes! Well done!".
 * The fourth solved, the piece goes into `save.pip.pieces` and he thanks her.
 *
 * - A task closed ends the request where it is: nothing of it is kept (the save is version 5 and keeps its shape), the
 *   next tap starts again from the first task. Stars and skills of the steps solved before stay hers - nothing is taken.
 * - The piece taken, a tap plays one task of his request again, for 1 star, chosen as a resident's finished chain
 *   chooses (src/game/planner.ts `replayStep`): the subject first - English or reading, by their shares over the last
 *   tasks (Season 2, part I) - then the weaker skill within it (LEARN-16).
 * - No resident (R10): no step of his is a step of a chain, no chain's step is his, he is not among the world's
 *   characters. His command never names a place at a resident (the world's own test of its places).
 * - The command is played outside a scene: she walks there by herself, no sparkles until its last rung. The world feeds
 *   `update` with where she is every frame and asks `goal` where the sparkles lead.
 *
 * Everything the request does to the game goes through `PipRequestEnv` (./pip-world.ts makes it of the game), so the
 * tests run the course with stand-ins.
 */
import type { Save } from '../core/save';
import type { Rng } from '../core/rng';
import { pick } from '../core/util';
import type { SpokenKey } from '../ui/strings';
import { MAP_PLACES } from '../ui/wordbook';
import { replayStep } from './planner';
import { storyDue, tellOnce } from './pip-told';
import { levelFor, recordTask, type SkillId } from './skills';
import { answerOf, type TaskResult } from './taskviews/panel';
import type { TaskType } from './tasks/types';
import { SUBJECT_OF, noteSubject } from '../s2/subjects';
import { kindsAt, type EnGoShow, type EnPlace, type EnPlaceKind } from './worldtasks/en-go';

/** The four tasks of his request in the worlds 1-2, in their order (layout §2). */
export const REQUEST = ['en_tap', 'note', 'en_go', 'en_count'] as const;
/**
 * Every step a request of his can have: the four of step 2 and those of the worlds 3-5 (step 3, part B, plan §2) - the
 * menu board to read and show him (tell), the things to give him (en_give), the signpost of the sky's islands.
 */
export type RequestStep = (typeof REQUEST)[number] | 'tell' | 'en_give' | 'signpost';
/**
 * His request in each world (plan §2): four tasks, English - reading - a command - the seam, as in the worlds 1-2. The sea's
 * note is the bottle post; the Sweet Land's reading is its menu board; the sky's, the signpost at the fork of its bridges.
 */
export const REQUESTS: Readonly<Record<string, readonly RequestStep[]>> = {
  fairy: REQUEST, forest: REQUEST,
  sea: ['en_tap', 'note', 'en_go', 'en_give'],
  sweet: ['en_tap', 'tell', 'en_go', 'en_give'],
  sky: ['en_tap', 'signpost', 'en_go', 'en_count'],
};
/** His request in `world`: its own, else that of the worlds 1-2. */
export const requestOf = (world: string): readonly RequestStep[] => REQUESTS[world] ?? REQUEST;
/** The steps she walks to in the world (no panel): his command, the signpost. */
export const WALKS = ['en_go', 'signpost'] as const;
const walks = (s: RequestStep): s is (typeof WALKS)[number] => (WALKS as readonly string[]).includes(s);
/** The steps of his request shown on the panel. */
export type PipPanelStep = Exclude<RequestStep, (typeof WALKS)[number]> & TaskType;
/** The panel steps of his request in the worlds 1-2: the replay after the piece picks one of them (LEARN-16). */
export const PANEL_STEPS = (REQUEST as readonly RequestStep[]).filter((s): s is PipPanelStep => !walks(s));
/** The panel steps of his request in `world`: its replay picks one of them. */
export const panelStepsOf = (world: string): PipPanelStep[] => requestOf(world).filter((s): s is PipPanelStep => !walks(s));

/** The skill each step is recorded to: the panel's (./taskviews/panel.ts SKILL), a command is a phrase, a signpost reading. */
export const STEP_SKILL: Readonly<Record<RequestStep, SkillId>> = {
  en_tap: 'en_words', note: 'read', en_go: 'en_phrases', en_count: 'en_words', tell: 'read', en_give: 'en_phrases', signpost: 'read',
};

/**
 * The stars of a step of his request (3, as a resident's step), and of a task played again once the piece is taken (1,
 * as a finished chain's replay): `PipRequestEnv.reward` gives them - with the number written in its call of addStars,
 * as src/game/no-penalties.test.ts reads every such call.
 */
export type PipReward = 'step' | 'again';

/** The number of the piece of `world` in `save.pip.pieces`: as the book reads it (MAP_PLACES, 1-based); 0 - none. */
export const pieceOf = (world: string) => (MAP_PLACES as readonly string[]).indexOf(world) + 1;

/** Does his request wait in `world`: the world keeps a piece and it is not found yet. */
export const requestWaits = (save: Pick<Save, 'pip'>, world: string) => pieceOf(world) > 0 && !save.pip.pieces.includes(pieceOf(world));

/**
 * The golden diamond over him: his request waits, he is shown, and neither the game nor he is busy (a conversation, a
 * task, a step of his request running - the command too, while she walks).
 */
export const markShown = (o: { shown: boolean; busy: boolean; running: boolean; waits: boolean }) => o.shown && !o.busy && !o.running && o.waits;

/** What the request does to the game: ./pip-world.ts makes it of `Game`, the tests of stand-ins. */
export interface PipRequestEnv {
  readonly save: Save;
  /** The world's id: the piece it keeps (`pieceOf`). */
  readonly world: string;
  /** The places of his commands (WorldDef.enPlaces) and where the commands are given (the world's EN_GIVEN). */
  readonly places: readonly EnPlace[];
  readonly given: { readonly x: number; readonly z: number };
  /** The game's randomness (ARCH-08): the kind a command names, the task played again. */
  readonly rng: Rng;
  /** A scene holding the controls (playScene); false - it did not start (the world was left meanwhile). */
  scene(name: string, body: () => Promise<void>): Promise<boolean>;
  /** A panel task through the planner, as a resident's step is (`g.task(() => g.plan.runTask(...))`). */
  panel(type: PipPanelStep, level: number): Promise<TaskResult>;
  /** The show of his command of `kind` (./worldtasks/en-go.ts `enGo`); null - no place of it in the ring. */
  go(kind: EnPlaceKind): EnGoShow | null;
  /**
   * The signpost of his request (the sky's, ./signpost-world.ts `runSignpost` at the world's post): it records `read`
   * itself; null - the world has no post or no place for it: the step is let go.
   */
  sign?(): Promise<TaskResult | null>;
  /** He says a line of his in English (its bubble with the translation): a line, or a set of variants (`pip_yes`). */
  pip(id: string): Promise<void>;
  /** He says his command: its clips (`EnGoShow.clips`). */
  command(clips: readonly string[]): Promise<void>;
  /** The cat says a line of hers. */
  cat(key: SpokenKey): Promise<void>;
  /** Her stars for a step solved (3) or a task played again (1): `g.addStars`. */
  reward(kind: PipReward): void;
  /** The save stored. */
  persist(): void;
  /** In the scene of the piece, after his thanks: what the world adds (his grandpa in the worlds 3-5, ./grandpa-world.ts). */
  afterPiece?(): Promise<void>;
  /** The close button of his command while she walks; null takes it away. */
  closer(close: (() => void) | null): void;
  /** A stop point after a step (./stops.ts): the cat's break may come in here. */
  stop(): Promise<void>;
}

export interface PipRequest {
  /** A tap on him: the request from its first task, the replay once the piece is taken, his command again while she walks. */
  tap(): void;
  /** The step running now, null when none (the debug door). */
  step(): RequestStep | null;
  /** A step of his runs: no mark over him, a tap on him starts nothing new. */
  running(): boolean;
  /** The command she walks to now, else null. */
  going(): EnGoShow | null;
  /** Every frame: where she is, the time, whether she walks by herself. */
  update(at: { x: number; z: number }, time: number, canMove: boolean): void;
  /**
   * Where the sparkles lead while his command runs: nowhere until its last rung (null), then to the nearest place of the
   * kind. Undefined: no command runs - the world's own goal.
   */
  goal(at: { x: number; z: number }): { x: number; z: number } | null | undefined;
  /** English turned off or the world left while his command runs: it is taken back, the request ends. */
  drop(): void;
  /** Settles when the request (or the replay) a tap started has ended, whichever way: the tests wait for it. */
  readonly settled: Promise<void>;
}

/**
 * The cat says "go by yourself, no sparkles" before the first command ever: a command never solved yet - the skill of
 * phrases has no task recorded (en_go is its only task in step 2) - and not told yet in this session. Read of the save,
 * not a flag in it: no new field, and the same in every world (a world's own flag would say it again in the forest).
 */
const freeTold = new WeakSet<Save>();
export const goFreeDue = (save: Save) => !freeTold.has(save) && (save.skills.en_phrases?.tasks ?? 0) === 0;

export function createPipRequest(env: PipRequestEnv): PipRequest {
  const { save } = env;
  // the cat's word of his new cap (the lines of step 2, cat_pip_cap; the customer's word of 2026-12-06: «Первая встреча») -
  // at the first time she meets him in the first world, before his first line there; once in a game (save.pip.told)
  const capWord = async () => {
    if (env.world !== 'fairy' || !tellOnce(save, 'pip_cat_cap')) return;
    env.persist();
    await env.cat('pip_cat_cap');
  };
  /** The next part of his story, told in place of his greeting `hi`; none left - the greeting. */
  const greet = async (hi: string) => {
    const part = storyDue(save);
    if (!part) { await env.pip(hi); return; }
    await env.pip(part.pip);
    await env.cat(part.cat);
    tellOnce(save, part.id);
    env.persist();
  };
  let step: RequestStep | null = null;
  let going: EnGoShow | null = null;
  let settled: Promise<void> = Promise.resolve();

  /** A solved step: recorded to its skill as a resident's step is, its stars, his praise. */
  async function reward(s: RequestStep, res: TaskResult, kind: PipReward, recorded = false) {
    // with a helper: no level up; a signpost records its skill itself
    if (!recorded) recordTask(save, STEP_SKILL[s], res.wrong, res.helped === true, { type: s, ...answerOf(res) });
    env.reward(kind);
    await env.pip('pip_yes');
  }

  /** A panel step of the request; false - closed: the request ends. */
  async function panelStep(s: PipPanelStep): Promise<boolean> {
    step = s;
    const res = await env.panel(s, levelFor(save, STEP_SKILL[s]));
    if (!res.solved) return false;
    await reward(s, res, 'step');
    await env.stop();
    return true;
  }

  /** His command; false - taken back. No place of any kind in the ring (a world without its list): the step is let go. */
  async function goStep(): Promise<boolean> {
    step = 'en_go';
    const kinds = kindsAt(env.places, env.given);
    if (!kinds.length) return true;
    const kind = pick(kinds, env.rng);
    if (goFreeDue(save)) { freeTold.add(save); await env.cat('pip_cat_go_free'); }
    const show = env.go(kind);
    if (!show) return true;
    going = show;
    env.closer(() => show.close());
    void env.command(show.clips);
    let res: TaskResult;
    try { res = await show.done; } finally { going = null; env.closer(null); }
    if (!res.solved) return false;
    await reward('en_go', res, 'step');
    noteSubject(save, 'en');     // a task of the world passes by the planner: the ring of the last subjects is told here
    await env.stop();
    return true;
  }

  /** The signpost of his request; false - closed. No post in the world: the step is let go. */
  async function signStep(): Promise<boolean> {
    step = 'signpost';
    const res = await env.sign?.() ?? null;
    if (!res) return true;
    if (!res.solved) return false;
    await reward('signpost', res, 'step', true);
    await env.stop();
    return true;
  }

  /** The fourth solved: the piece of this world, his thanks; the cat on the first piece, his home on the second. */
  async function givePiece() {
    const n = pieceOf(env.world);
    if (!save.pip.pieces.includes(n)) save.pip.pieces.push(n);
    env.persist();
    const count = save.pip.pieces.length;
    await env.pip('pip_piece');
    if (count === 1) await env.cat('pip_cat_piece');
    if (count === 2) await env.pip('pip_mum');
    await env.pip('pip_more');
    await env.pip('pip_thanks');
    await env.afterPiece?.();
  }

  async function request() {
    const steps = requestOf(env.world);
    let first = true;
    // the panel steps in a row in one scene, by him (the first opens with his "Look, look!", the last gives the piece);
    // a step she walks to (his command, the signpost) outside a scene: she walks by herself
    for (let i = 0; i < steps.length;) {
      const s = steps[i];
      if (walks(s)) {
        if (!await (s === 'en_go' ? goStep() : signStep())) return;
        i++;
        continue;
      }
      let j = i;
      while (j < steps.length && !walks(steps[j])) j++;
      const run = steps.slice(i, j) as PipPanelStep[], last = j === steps.length, opening = first;
      let on = true;
      const started = await env.scene(opening ? 'pip request' : 'pip request end', async () => {
        if (opening) { await capWord(); await greet('pip_look'); }
        for (const p of run) if (!(on = await panelStep(p))) return;
        if (last) await givePiece();
      });
      first = false;
      if (!started || !on) return;
      i = j;
    }
    // a request ending with a walk gives the piece in a scene of its own
    if (walks(steps[steps.length - 1])) await env.scene('pip request end', givePiece);
  }

  /** The piece taken: one task of his - its subject by the shares, then the weaker skill (part I, LEARN-16) - for a star. */
  async function again() {
    await env.scene('pip again', async () => {
      await capWord();
      await greet('pip_hi_world');
      // the subject by the shares over the last tasks, then the weakest skill within it (as a finished chain's replay),
      // not his own last one nor the skill of the task just before (LEARN-16)
      const s = replayStep(panelStepsOf(env.world), { skill: (x) => STEP_SKILL[x], subject: (x) => SUBJECT_OF[x] }, save, env.rng, 'pip');
      step = s;
      const res = await env.panel(s, levelFor(save, STEP_SKILL[s]));
      if (res.solved) { await reward(s, res, 'again'); await env.stop(); }
    });
  }

  return {
    tap() {
      if (going) { void env.command(going.clips); return; }
      if (step !== null) return;
      const run = requestWaits(save, env.world) ? request : again;
      // a step that threw ends the request as a closed one would (a scene reports its own failure itself)
      settled = run().catch((e: unknown) => { console.error('pip request failed:', e); }).finally(() => { step = null; going = null; });
    },
    step: () => step,
    running: () => step !== null,
    going: () => going,
    update(at, time, canMove) { going?.update(at, time, canMove); },
    goal: (at) => (going ? going.goal(at) : undefined),
    drop() { going?.close(); },
    get settled() { return settled; },
  };
}
