/**
 * The panel of a task (ARCH-09): it shows a task's description (`tasks/<type>.ts`) on `#task` and plays it out.
 * A task never punishes: a wrong tap shakes, the cat encourages, and a type-specific hint follows (`flow.ts`).
 *
 * The show of each type is its own module (`taskviews/<type>.ts`); it only draws and wires the taps, and draws no
 * random numbers: every choice of the task is in the description. `runTask` makes the description from the task's rng.
 * The shows are drawn by `hints.css` (the composition of a number by its own `compose.css`, the neighbours of a number
 * by `neighbors.css`, the signs by `signs.css`, the tasks in breadth by `wide.css`).
 *
 * The help of a task has its buttons in a corner of the panel. «Підкажи» (the customer's word of 2026-12-01) is free
 * and stands on every task with a hint, before any mistake: the first rung of the hint at once - the way said, nothing
 * shown - and the first mistake then goes on with the second rung. The helpers (src/game/helpers.ts) stand there only
 * when she has one and where it gives something: the owl - before any mistake, the second rung at once, the solution
 * shown together (and the first mistake then goes on with the third); the abacus - in a task with a number on the
 * levels without ten frames, the task drawn again with its things in ten frames (`PanelCtx.framed`). None gives the
 * answer; a task solved with any of them raises no level (src/game/skills.ts `recordTask`).
 */
import { keepBubbleOff } from '../../ui/bubble-cover';
import { createRng, type Rng } from '../../core/rng';
import { keepAwake } from '../../core/awake';
import { volume, type Spoken } from '../../core/audio';
import { t, type Key, type SpokenKey } from '../../ui/strings';
import { generate, type SpecOf, type TaskSpec } from '../tasks/index';
import type { Cond, ScreenAsk, TaskType } from '../tasks/types';
import { NO_CONDITION, conditionText, isQuestion, litPieces, wordsOf } from '../tasks/condition';
import { packShow, stageAsAsked } from '../pack';
import { isWide, type SkillId } from '../skills';
import type { TaskHelpers } from '../helpers';
import type { HelperId } from '../shop';
import { MS_MAX } from '../answers';
import { seenClock } from '../../core/seen';
import { FRAMES_FROM } from './tenframe';
import { afterMistake, type FlowVoice, type ShownHint } from './flow';
import { WON_MS, clearFlights, flyRight, flyWrong, type Slot } from './fly';
import { numpad } from './numpad';
import { icon, signHtml } from '../../ui/icons';
import { artKnown, loadArt } from '../../core/art';
import { speakerId } from '../../core/voice';
import { isTens } from '../tasks/tens';
import { countView } from './count';
import { addView } from './add';
import { subView } from './sub';
import { compareView } from './compare';
import { patternView } from './pattern';
import { oddView } from './odd';
import { pairsView } from './pairs';
import { orderView } from './order';
import { sortView } from './sort';
import { simonView } from './simon';
import { missingView } from './missing';
import { houseView } from './house';
import { neighborsView } from './neighbors';
import { signsView } from './signs';
import { diffView } from './diff';
import { puzzleView } from './puzzle';
import { enTapView } from './en_tap';
import { enCountView } from './en_count';
import { noteView } from './note';
import { sum3View } from './sum3';
import { gapView } from './gap';
import { chainView } from './chain';
import { exprsView } from './exprs';
import { storyView } from './story';
import { riddleView } from './riddle';
import { measureView } from './measure';
import { timeView } from './time';
import { enGiveView } from './en_give';
import { tellView } from './tell';
import { enLetterView } from './en_letter';
import { enWordView } from './en_word';
import { enTalkView } from './en_talk';
import './hints.css';

/**
 * The skill a task of each type trains (LEARN-03): the save keeps a level per skill (src/game/skills.ts). A task in
 * breadth (LEARN-27: sum3, gap, chain, exprs, story) is recorded to the skill that asked for it (src/game/wide.ts); the one named here is the
 * skill it belongs to when nothing asked. A new type goes to the end: the tests take their seeds by this order.
 */
export const SKILL: Record<TaskType, SkillId> = {
  count: 'count', add: 'add', sub: 'sub', compare: 'compare', order: 'series', pattern: 'pattern',
  pairs: 'memory', simon: 'memory', odd: 'classify', sort: 'classify', missing: 'compose', house: 'compose',
  neighbors: 'series', signs: 'compare', diff: 'attention', puzzle: 'assemble',
  en_tap: 'en_words', en_count: 'en_words', note: 'read',
  sum3: 'add', gap: 'sub', chain: 'add', exprs: 'add', story: 'sub',
  en_give: 'en_phrases', tell: 'read',
  en_letter: 'en_read', en_word: 'en_read', en_talk: 'en_phrases',
  riddle: 'problems',
  measure: 'measure',
  time: 'time',
};

/** `helped`: the free hint or a helper (src/game/helpers.ts) was taken in this task: the level does not grow for it. */
export interface TaskResult { solved: boolean; wrong: number; helped?: boolean }
/**
 * Of a task solved on the panel: its type, the ms it was seen from its showing to the right answer (src/core/seen.ts: the
 * time the page was hidden left out, a slow device counted short) and `away` when the page was hidden at some moment of
 * it - for the parents' report and the level rule (src/game/answers.ts). Kept by the result object, not in it: a result
 * is what every task gives back, of the panel or of the world (a task in the world has none of this).
 */
const answered = new WeakMap<TaskResult, { type: string; ms?: number; away?: boolean; hint?: boolean; typed?: boolean; words?: number }>();
/**
 * The type and the time of the task whose result is `res` (empty for a task closed or played in the world); `hint` -
 * the only help taken in it was the free hint (no helper of the shop); `typed` - the answer was typed in digits (LEARN-29);
 * `words` - the words of the condition read on the panel (LEARN-15: time to read them, src/game/answers.ts `slowAfter`).
 */
export const answerOf = (res: TaskResult): { type?: string; ms?: number; away?: boolean; hint?: boolean; typed?: boolean; words?: number } => answered.get(res) ?? {};
/**
 * What the game asks the cat to say. `wrong` and `hint` return the end of their line, so the next step can wait for it.
 * A line that is cut off by a newer one settles at once as well: a settled promise does not mean "heard to the end",
 * and whoever waits must check for itself that its step is still wanted.
 */
export interface TaskHooks {
  /** Who asks, as the emoji of its face (src/game/context.ts hooksFor: the speaker); drawn at the panel's left corner. Absent - the cat. */
  face?: string;
  /**
   * The task is given: a question of a task (`t_*`, ../tasks/condition.ts `isQuestion`) is read - who gives it says a
   * general line, the condition (`cond`, with the very example's numbers, else the question's text) stands on the panel
   * (`onPanel`) or, in the world, in the bubble; any other line (a world's own, the pack's) is said as it is.
   * May return the end of what is said: a task whose way is said beforehand (`wayFirst`) waits for it.
   */
  prompt(key: Key, cond?: Cond, onPanel?: boolean): Spoken | void;
  /** The condition on the panel was rewritten by the task itself (Watch and repeat: «Дивись» → «Повтори»): a bubble that shows it follows. */
  reword?(text: string): void;
  /**
   * Show the question of a task asked in English (../tasks/types.ts `ScreenAsk`): its text in the bubble, never said by
   * the cat (no clip of it exists: it must never reach the synthesizer), and its English clips said. Absent: nothing.
   */
  screen?(ask: ScreenAsk): void;
  /**
   * A line of the cat about his own answer (src/game/cat-check.ts), with its subtitle, whoever gives the task; `thanks` -
   * the last one, said in the place of the praise after the task. Its end is waited for before the panel goes. Absent: nothing.
   */
  cat?(key: SpokenKey, thanks?: boolean): Spoken;
  number(n: number): void;         // say a number aloud while counting
  wrong(): Spoken;                 // gentle "try again"
  hint(key: SpokenKey): Spoken;    // the cat says the hint aloud, with its subtitle
  good(): void;                    // right-answer chime
  /**
   * The task is over: solved, or closed with its cross; `ms` - from its showing to the right answer, when solved and
   * measured. For what is noted of the end alone (the stories of the funny word problems in the parents' report,
   * src/s3/riddle-log.ts); the result is the caller's as ever. Absent: nothing.
   */
  ended?(spec: TaskSpec, res: TaskResult, ms?: number): void;
  /** Her helpers (the owl, the abacus) and the count of the free hints; absent - no button of help on the panel. */
  helpers?: TaskHelpers;
}

/** What a show gets from the panel: where to draw, the cat, and the task as it goes on. */
export interface PanelCtx {
  stage: HTMLElement; opts: HTMLElement; hooks: TaskHooks;
  wrongs: number; alive: boolean;
  /** The mistake (value of `wrongs`) after which the child last counted the things by herself; -1 = not yet. */
  own: number;
  /** `later`: ms the end waits beyond its usual 1.1 s, for the answer flown into its place to be seen (./fly.ts). */
  right(later?: number): void; wrong(el?: HTMLElement): void;
  /** The hint of this task type: the line the cat says, and the solution shown once the line has ended. */
  hint: ShownHint | null;
  cheat: () => void;
  /** The abacus was taken: the show lays its things out in ten frames whatever the level. */
  framed?: boolean;
  /** The numerical answer is typed in digits (levels 6 and up, LEARN-29, ./numpad.ts), not chosen: `options` gives the panel. */
  typed?: boolean;
  /** The cat's wrong answer is off and she is choosing the right one (./check.ts): kept when the abacus has the task drawn again. */
  mending?: boolean;
  /** Writes `text` as the condition of the task (the sequence to repeat: «Тепер повтори!» once the show is over). */
  cond(text: string): void;
}
/** The show of one task type: draws the description on the panel and wires its taps. */
export type PanelView<T extends TaskType> = (spec: SpecOf<T>, c: PanelCtx) => void;
type Views = { [T in TaskType]?: PanelView<T> };

// ---------- shared by the shows ----------

export const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export const tap = (e: HTMLElement, fn: () => void) => e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); fn(); });
/** ms: the panel waits no longer than this for the cat's thanks (src/game/cat-check.ts) to end. */
export const THANKS_MAX = 6000;
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One button per thing, each with its tilt from the task's description (one tilt per thing). */
export function items(parent: HTMLElement, emoji: string, tilt: readonly number[], cls = '') {
  return tilt.map((r) => {
    const b = el('button', 'it ' + cls, emoji);
    b.style.setProperty('--r', `${r}deg`);
    parent.appendChild(b); return b;
  });
}
export function badge(e: HTMLElement, n: number) { e.querySelector('i')?.remove(); const b = el('i', '', String(n)); e.appendChild(b); }

/**
 * Answer buttons, judged by the task's model; returns the correct one. `slot`: the empty place "?" of the show - the
 * answer given flies into it (./fly.ts); a wrong one flies back.
 */
export function options<V extends number | string>(c: PanelCtx, values: readonly V[], right: (v: V) => boolean, slot?: Slot) {
  // a number to 100 (levels 6 and up) is typed in digits, not chosen (LEARN-29)
  const answer = values.find(right);
  if (c.typed && typeof answer === 'number') return numpad(c, answer, right as (v: number) => boolean, slot);
  let ok!: HTMLElement;
  for (const v of values) {
    const b = el('button', 'opt', String(v));
    if (right(v)) ok = b;
    // a tap after the end judges as before (it marks its button) but flies nothing
    tap(b, () => {
      const fly = slot && c.alive;
      if (right(v)) { b.classList.add('yes'); c.right(fly ? flyRight(b, slot) : 0); return; }
      if (fly) flyWrong(b, slot);
      b.classList.add('no'); c.wrong(b);
    });
    c.opts.appendChild(b);
  }
  c.cheat = () => ok.dispatchEvent(new PointerEvent('pointerdown'));
  return ok;
}
/** Lights `e` as the answer: the hint step "pulse the answer" on the panel. */
export const pulseOf = (e: HTMLElement | null) => (e ? () => { e.classList.add('pulse'); } : null);

/** Numbers every element one by one, aloud: the "let's count together" hint. A newer mistake stops the count: its own round will count again. */
export async function countAloud(c: PanelCtx, list: HTMLElement[]) {
  const round = c.wrongs;
  for (const e of list) e.querySelector('i')?.remove();
  for (let i = 0; i < list.length && c.alive && c.wrongs === round; i++) { badge(list[i], i + 1); list[i].classList.add('hit'); c.hooks.number(i + 1); await wait(750); }
}

// ---------- the shows ----------

// The shows import the helpers above and this module imports the shows: a cycle, which holds because nothing of a show
// is used while the modules load. The list is built at a call, so a show loaded first never meets an unready binding.
const viewOf = <T extends TaskType>(type: T) => ({
  count: countView, add: addView, sub: subView, compare: compareView, pattern: patternView,
  odd: oddView, pairs: pairsView, order: orderView, sort: sortView, simon: simonView, missing: missingView, house: houseView,
  neighbors: neighborsView, signs: signsView, diff: diffView, puzzle: puzzleView, en_tap: enTapView, en_count: enCountView, note: noteView,
  sum3: sum3View, gap: gapView, chain: chainView, exprs: exprsView, story: storyView, en_give: enGiveView, tell: tellView,
  en_letter: enLetterView, en_word: enWordView, en_talk: enTalkView, riddle: riddleView, measure: measureView, time: timeView,
} satisfies Views as Views)[type] as PanelView<T> | undefined;

/**
 * Does the abacus give something in this task: a task with things to count whose show does not lay them out in ten
 * frames by itself (count, add, take away below FRAMES_FROM; the missing number up to 10; the signs, whose things are
 * shown by the second rung only).
 */
export function abacusHelps(spec: TaskSpec): boolean {
  switch (spec.type) {
    case 'count': case 'add': case 'sub': return spec.level < FRAMES_FROM;
    case 'missing': return spec.body.sum <= 10;
    case 'signs': return true;
    default: return false;
  }
}

/**
 * Whether the free hint has something to give in the task shown: it has a hint, and its first rung is not said by the
 * task itself at its start (`wayFirst`: such a task has heard the way already; the owl still has its second rung to give).
 */
export const hintFits = (c: Pick<PanelCtx, 'hint'>, wayFirst = false): boolean => c.hint !== null && !wayFirst;

let current: PanelCtx | null = null;
/** Test hook: solves the task on screen the way a child would (through the same handlers). */
export function cheatTask() { current?.cheat(); return !!current; }

/** Shows the described task on the panel; ends when it is solved or closed. */
export function showTask(spec: TaskSpec, hooks: TaskHooks): Promise<TaskResult> {
  // a type of the pack of the logic tasks has its show there (src/game/pack.ts)
  const view = viewOf(spec.type) ?? (packShow(spec.type) as PanelView<TaskType> | undefined);
  if (!view) throw new Error(`no panel show for the task type "${spec.type}"`);
  const root = document.getElementById('task')!, stage = document.getElementById('taskStage')!, opts = document.getElementById('taskOpts')!;
  const close = document.getElementById('taskClose')!;
  stage.className = 't-stage t-' + spec.type; stage.innerHTML = ''; opts.innerHTML = ''; opts.classList.remove('typed'); stage.removeAttribute('style'); delete stage.dataset.shown;
  root.classList.remove('hidden', 'won'); clearFlights(root);
  const card = root.querySelector('.t-card') ?? root;
  card.querySelector('.t-helps')?.remove();
  // the face of who asks, at the corner of the window (the customer's mock-up of 2026-12-15): the cat drawn, anyone else by its emoji
  let faceEl = document.getElementById('taskFace');
  if (!faceEl) { faceEl = el('div', 't-face'); faceEl.id = 'taskFace'; card.insertBefore(faceEl, card.firstChild); }
  // (an example the cat worked out himself is his to ask about, whoever gives the task: src/game/cat-check.ts)
  const face = spec.check ? '🐱' : hooks.face ?? '🐱';
  faceEl.innerHTML = face === '🐱' ? signHtml('tab-cat', '🐱') : `<span class="fe">${face}</span>`;
  faceEl.dataset.face = face;
  // a resident's face is a picture of his model (the art bank, `face-<id>`) once it is there; the emoji stays till then and where there is none
  const who = face !== '🐱' ? speakerId(face) : null, shown = faceEl;
  if (who && artKnown(`face-${who}`)) {
    void loadArt(`face-${who}`).then((img) => {
      if (!img || !shown.isConnected || shown.dataset.face !== face) return;
      const c = img.cloneNode(false) as HTMLImageElement;
      c.className = 'fa'; c.alt = ''; c.draggable = false;
      shown.replaceChildren(c);
    });
  }
  // the condition, read (the customer's «условие пишется текстом» of 2026-12-11): over the stage, its numbers in digits
  const condText = spec.prompt !== null && isQuestion(spec.prompt) && !NO_CONDITION.includes(spec.type) ? conditionText(spec.prompt, spec.cond) : null;
  let condEl = document.getElementById('taskCond');
  if (!condEl) { condEl = el('div', 't-cond'); condEl.id = 'taskCond'; card.insertBefore(condEl, stage); }
  const writeCond = (text: string | null) => { condEl!.replaceChildren(); condEl!.classList.toggle('hidden', !text); condEl!.classList.remove('lit'); if (text) condEl!.textContent = text; };
  writeCond(condText);
  // (the cat's request is read as well: the time to do it is hers, ../answers.ts `slowAfter`)
  const words = (condText === null ? 0 : wordsOf(condText)) + (spec.check ? wordsOf(t(spec.check.ask)) : 0);
  // the cat's bubble off the line of the condition: a long hint of a high rung reached over it on a low window - its
  // words smaller to fit over it, out of sight only when even so they would not and the voice says them (src/ui/bubble-cover.ts)
  const bubbleOff = keepBubbleOff(() => (condEl && !condEl.classList.contains('hidden') ? condEl : null), () => volume.voice > 0);
  return new Promise((resolve) => {
    /** `helped`: any help was taken; `paid`: a helper of the shop among it. */
    let helped = false, paid = false;
    /** The rungs the free hint and the owl have given already: the mistakes go on from the next one. */
    let given = 0;
    const helps = el('div', 't-helps');
    // the time of the answer: what she saw of the task from now to the right answer (src/core/seen.ts), measured up to the
    // ceiling of the report; the screen is kept on for as long (src/core/awake.ts), so that a child who thinks is not
    // left with a dark phone and her time is measured whole
    const seen = seenClock(MS_MAX), sleep = keepAwake(MS_MAX);
    let answeredMs: number | undefined, away = false;
    const finish = (solved: boolean) => {
      c.alive = false; current = null; helps.remove(); root.classList.add('hidden'); clearFlights(root); bubbleOff();
      seen.stop(); sleep();
      const r: TaskResult = helped ? { solved, wrong: c.wrongs, helped } : { solved, wrong: c.wrongs };
      const hint = helped && !paid ? { hint: true } : {};
      const typed = c.typed ? { typed: true } : {};
      const read = words ? { words } : {};
      if (solved) answered.set(r, answeredMs === undefined ? { type: spec.type, ...hint, ...typed, ...read } : { type: spec.type, ms: answeredMs, ...(away ? { away } : {}), ...hint, ...typed, ...read });
      hooks.ended?.(spec, r, solved ? answeredMs : undefined);
      resolve(r);
    };
    // the cat's own answer is counted again together, not "tried once more" (src/game/cat-check.ts)
    const voice: FlowVoice = spec.check && hooks.cat ? { wrong: () => hooks.cat!('check_again'), hint: (key) => hooks.hint(key) } : hooks;
    const c: PanelCtx = {
      // a task in breadth comes on the top level 8 with its numbers to 20 (src/game/wide.ts): its answers stay to choose
      stage, opts, hooks, wrongs: 0, alive: true, own: -1, hint: null, cheat: () => {}, typed: isTens(spec.level) && !isWide(spec.type),
      cond: (text) => { writeCond(text); if (text) hooks.reword?.(text); },
      // The end is set before the sound: whatever the sound does, a right answer always ends the task (a panel left up
      // with its answer taken and no end - the walkthrough's "quest stuck" - was the one way a chain could stand still).
      right(later = 0) {
        if (!c.alive) return;
        answeredMs = seen.ms(); away = seen.away(); seen.stop(); sleep();
        c.alive = false; root.classList.add('won');
        let thanks: Promise<unknown> | undefined;
        setTimeout(() => { if (thanks) void Promise.race([thanks, wait(THANKS_MAX)]).then(() => finish(true)); else finish(true); }, WON_MS + later);
        try { hooks.good(); if (spec.check) thanks = hooks.cat?.(spec.check.right ? 'check_right' : 'check_fixed', true); } catch { /* no sound */ }
      },
      wrong(e) {
        if (!c.alive) return;
        const round = ++c.wrongs;
        if (e) e.classList.add('no');
        void afterMistake(c, round, voice);
      },
    };
    current = c;
    close.onclick = () => { if (c.alive) finish(false); };
    const draw = () => {
      (view as PanelView<TaskType>)(spec, c);
      // The rung whose line has ended and whose show has run is marked on the stage (no style): the walkthrough waits
      // for it instead of a pause, and then checks what that rung put on screen (tools/shot.mjs, R16). After the free
      // hint or the owl a mistake goes on from the rung after the ones she was given.
      const shown = c.hint;
      if (shown) c.hint = { key: (round) => shown.key(round + given), show: (round) => { stage.dataset.shown = String(round + given); shown.show(round + given); } };
    };
    draw();
    // ---- the help: the free hint on every task with a hint, a button for each helper she has where it gives something ----
    const add = (id: string, icon: string, take: () => boolean, on: () => void) => {
      const b = el('button', 't-help', icon);
      b.id = id;
      tap(b, () => { if (!c.alive || !take()) return; helped = true; b.remove(); on(); if (!helps.children.length) helps.remove(); });
      helps.appendChild(b);
      return b;
    };
    const button = (id: HelperId, icon: string, on: () => void) => {
      const b = add(id === 'owl' ? 'taskOwl' : 'taskAbacus', icon, () => hooks.helpers?.use(id) === true, () => { paid = true; on(); });
      b.dataset.id = id;
      return b;
    };
    // Rung `rung` of the hint now, as after a mistake: its line, then what it shows (the way shows nothing; a rung of no
    // line - the English tasks - shows its steps at once). A mistake made meanwhile starts its own round. Giving a rung
    // is no help by itself: the mark of help is the button's (`add`), so a task may say its own way with this.
    // The owl asked while the line of the free hint still sounds cuts that line off: only the rung asked for last shows.
    let asked = 0;
    const give = (rung: number) => {
      given = rung;
      const shown = c.hint!, round = c.wrongs, turn = ++asked, key = shown.key(0);
      void (key ? hooks.hint(key) : Promise.resolve()).then(() => { if (c.alive && c.wrongs === round && turn === asked) shown.show(0); });
    };
    if (hooks.helpers && c.hint) {
      const own: HTMLElement[] = [];
      // the free hint, where it has something to give (`hintFits`): the first rung; counted for the parents, nothing spent
      // with a condition to read it lights its numbers and key words, the cat's «Прочитай ще раз, повільно» (the plan of
      // 2026-12-11: «Підкажи» never reads the condition aloud) in the place of the first rung, the way - the mistakes go on
      // from the second (rungs 2-3 stay as they are); without a condition, or one with nothing to light («Скільки тут
      // яблук?») - the first rung
      const lights = condText !== null && litPieces(condText).some((p) => p.lit);
      const onCond = () => { given = 1; condEl!.replaceChildren(...litPieces(condText!).map((p) => (p.lit ? el('mark', '', p.text) : document.createTextNode(p.text)))); condEl!.classList.add('lit'); void hooks.hint('h2_note'); };
      const hint = hintFits(c, spec.wayFirst === true) ? add('taskHint', '💡', () => true, () => { hooks.helpers?.hint?.(); if (lights) onCond(); else give(1); }) : null;
      hint?.replaceChildren(icon('hint'));   // the drawn bulb (src/ui/icons.ts), the emoji until it is there
      if (hint) own.push(hint);
      // the owl: the second rung at once, whether the first was asked for or not; the free hint has nothing to add after it
      if (hooks.helpers.has('owl')) own.push(button('owl', '🦉', () => { hint?.remove(); give(2); }));
      // a mistake before they were asked: the hint is on its way already, they have nothing to add
      const was = c.wrong.bind(c);
      c.wrong = (e) => { for (const b of own) b.remove(); if (!helps.children.length) helps.remove(); was(e); };
    }
    if (hooks.helpers?.has('abacus') && abacusHelps(spec)) {
      button('abacus', '🧮', () => {
        c.framed = true;
        stage.innerHTML = ''; opts.innerHTML = '';
        draw();
      });
    }
    if (helps.children.length) card.appendChild(helps);
    const question = spec.check && hooks.cat ? hooks.cat(spec.check.ask) : spec.prompt === null ? hooks.screen?.(spec.screen) : hooks.prompt(spec.prompt, spec.cond, condText !== null);
    // The way said beforehand (LEARN-33, her first equalities of sticks): once the question has ended - if she has made
    // no mistake and asked for no rung meanwhile (either brings its own). It is the task's own doing, no helper taken:
    // the result carries no `helped`, and a solve with no mistake is a clean one.
    // (The end of the question is what `hooks.prompt` gives back. Hooks whose `prompt` returns nothing - a world's
    // wrappers that say their own words first, src/game/task-words.ts and the like - would have the way said at
    // once, over those words: the tasks of the pack are given through `g.hooksFor` alone, which returns it.)
    if (spec.wayFirst && c.hint) void Promise.resolve(question).then(() => { if (c.alive && c.wrongs === 0 && given === 0) give(1); });
  });
}

/**
 * `rng` is the source of every random choice of the task (ARCH-08); the game passes its own, seeded by `?seed=`.
 * Without it the task is as random as before: the default is taken at each call.
 */
export function runTask(type: TaskType, level: number, hooks: TaskHooks, rng: Rng = createRng(null)): Promise<TaskResult> {
  // a type of the pack of the logic tasks: `level` is the very stage asked for (the debug door), not the save's
  stageAsAsked(type);
  return showTask(generate(type, level, rng), hooks);
}
