/**
 * The funny word problem of the day (PLAY-63, LEARN-41; the customer's words of 2026-12-06 - the first world is the one
 * she goes back to, a reason to come tomorrow): once a day, in the hub or the first world, on a screen that is hers, the
 * cat offers a problem of its own - «У мене є смішна задачка! Хочеш?» - on the card of a choice (src/ui/choice-card.ts).
 * «Так!» opens it on the panel; solved, it is recorded to «Задачі» and gives 3 ⭐ and the cat's praise. ✕, or the
 * problem closed, puts it off to tomorrow with nothing lost. A card taken away because the screen is no longer hers is
 * offered again at the next calm moment, the same story with the same numbers.
 *
 * The day is the local date (`dayKey`). Its story and its numbers come from the day, not from the game's randomness: the
 * same all day, a reload changes nothing. A save whose day of the problem is later than today (the clock turned back)
 * gets no second one. The save's field `riddleDay` (src/core/save.ts) keeps the day, its story and how it ended.
 *
 * `riddleDayState` is the walkthrough's lever (window.__game.riddleDay, ?debug only, src/game/debug.ts): under ?debug the
 * problem of the day is held until the walkthrough lets it go, or it would come into the blocks of every piece; `day` -
 * the day the game takes as today; `wait` - the seconds of a calm screen before the card (a runner's frames are slow:
 * game time runs many times slower there than on a phone).
 */
import type { RiddleDayMark, Save } from '../core/save';
import { createRng } from '../core/rng';
import { speaking } from '../core/voice';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, withdrawCard } from '../ui/choice-card';
import { t } from '../ui/strings';
import { TALES, type Tale } from '../s3/riddle-tales';
import type { Game } from './context';
import { dayKey } from './playtime';
import { calmScreen } from './say-later';
import { offers } from './offers';
import { levelFor, recordTask } from './skills';
import { riddleExample, talesFor } from './tasks/riddle';
import { capsOf } from './tasks/number-cap';
import { answerOf, showTask, type TaskResult } from './taskviews/panel';

/**
 * Where the cat offers it: the hub and the first world, her own (`DEFAULT_WORLD` of src/worlds/index.ts - named here, a
 * value import of the registry would bring every world along).
 */
export const RIDDLE_DAY_PLACES: readonly string[] = ['hub', 'fairy'];
/** The seconds of game time the screen stays calm before the card comes: not the moment she arrives. */
export const RIDDLE_DAY_WAIT_S = 6;
/** The stars a problem of the day gives. */
export const RIDDLE_DAY_STARS = 3;
/** The stories of the last problems played (Save.riddleLog) the problem of the day leaves out while others are there. */
export const RIDDLE_DAY_FRESH = 10;
/** The card: its box, who asks, its ✕ (src/ui/choice-card.ts). */
export const RIDDLE_DAY_CARD = { id: 'riddleDayCard', who: '🐱', cls: 'riddle-day-card', closeId: 'riddleDayNo' } as const;

/** The walkthrough's lever; the game never pulls it. */
export const riddleDayState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };

/** Today as the problem of the day reads it: the local date, or the day the walkthrough set. */
export const riddleDayToday = (now = Date.now()): string => riddleDayState.day ?? dayKey(new Date(now));

/** Whether the problem of `day` is still to come: not ended that day, and the save's day not later than it. */
export function riddleDayDue(s: Pick<Save, 'riddleDay'>, day: string): boolean {
  const m = s.riddleDay;
  if (!m) return true;
  if (m.day > day) return false;      // the clock turned back: no second problem
  return m.day < day || m.end === undefined;
}

/**
 * The story of `day`: the one offered that day already, while it is still a story of the game; else, of the stories of
 * her level of «Задачі», one not played lately (Save.riddleLog) when there is such, drawn by the day.
 */
export function storyOfDay(s: Pick<Save, 'riddleDay' | 'riddleLog' | 'skills' | 'fixed'>, day: string): Tale {
  const shown = s.riddleDay?.day === day ? TALES.find((x) => x.id === s.riddleDay!.id) : undefined;
  if (shown) return shown;
  // of those her addition and subtraction can count (./tasks/number-cap.ts)
  const all = talesFor(levelFor(s as Save, 'problems'), capsOf(s as Save));
  const recent = new Set((s.riddleLog ?? []).slice(-RIDDLE_DAY_FRESH).map((e) => e.id));
  const fresh = all.filter((x) => !recent.has(x.id));
  const pool = fresh.length ? fresh : all;
  return pool[Math.floor(createRng(`riddle-${day}`)() * pool.length)];
}

/** The problem of `day` on the panel: its story on her level, its numbers drawn by the day (within her addition and subtraction). */
export function problemOfDay(s: Save, day: string) {
  return riddleExample(levelFor(s, 'problems'), storyOfDay(s, day), createRng(`riddle-${day}`), capsOf(s));
}

/** Those told of a problem of the day solved, with its level: `off` lets go. The game has none: the day's reward is
 *  its 3 stars, given below. */
const solvedHooks = new Set<(level: number) => void>();
export function onRiddleSolved(fn: (level: number) => void): () => void {
  solvedHooks.add(fn);
  return () => { solvedHooks.delete(fn); };
}

export interface RiddleDay {
  update(dt: number, canMove: boolean): void;
  /** What the walkthrough reads (?debug). */
  state(): { today: string; due: boolean; open: boolean; playing: boolean; held: boolean; mark: RiddleDayMark | null; solved: number; withdrawn: number };
}

const installed = new WeakMap<Game, RiddleDay>();
/** The problem of the day, once installed (src/main.ts); the loop updates it (src/game/loop.ts). */
export const riddleDayOf = (g: Game): RiddleDay | undefined => installed.get(g);

export function installRiddleDay(g: Game): RiddleDay {
  let calm = 0, open = false, playing = false, actionsAt = '', solved = 0, withdrawn = 0;
  const mark = (day: string, id: string, end?: RiddleDayMark['end']) => { g.save.riddleDay = end ? { day, id, end } : { day, id }; g.persist(); };

  const play = async (day: string, id: string): Promise<TaskResult> => {
    const s = g.save, spec = problemOfDay(s, day);
    const res = await g.task(() => showTask(spec, g.hooksFor('🐱')));
    g.plan.done(spec, res);
    if (!res.solved) { mark(day, id, 'later'); return res; }
    recordTask(s, 'problems', res.wrong, res.helped === true, { type: 'riddle', ...answerOf(res) });
    mark(day, id, 'solved');
    g.addStars(3, g.above(g.hero.root.position, 1.4));   // RIDDLE_DAY_STARS, a number in the call (src/game/no-penalties.test.ts)
    solved++;
    for (const f of solvedHooks) f(spec.level);
    void g.praise();
    return res;
  };

  const offer = (day: string) => {
    const story = storyOfDay(g.save, day);
    mark(day, story.id);                // the story of the day from now on, whatever comes between
    open = true; actionsAt = actionsNow(); offers.took('card');
    void g.speech.line('riddle_offer', 'hint', 6000);
    void chooseOne(RIDDLE_DAY_CARD, [{ id: 'riddleDayYes', icon: '🧩', text: t('dare_yes') }]).then(async (i) => {
      open = false; calm = 0;
      if (i === -2) { withdrawn++; return; }          // taken away: offered again at the next calm moment
      if (i < 0) { mark(day, story.id, 'later'); return; }
      playing = true;
      try { await play(day, story.id); } finally { playing = false; }
    });
  };

  const api: RiddleDay = {
    update(dt, canMove) {
      // the card only on a screen that is hers: a book, a shop, a task or a scene over it, another card due, the action
      // button come or gone - taken away with nothing picked
      if (open) {
        if (!calmScreen(g, canMove) || actionsNow() !== actionsAt || cardsHeld(RIDDLE_DAY_CARD.id)) withdrawCard(RIDDLE_DAY_CARD.id);
        return;
      }
      const today = riddleDayToday();
      const due = !playing && !riddleDayState.held && offers.may('card') && RIDDLE_DAY_PLACES.includes(g.worldId) && g.started() && riddleDayDue(g.save, today);
      if (!due || !calmScreen(g, canMove) || cardsBusy() || cardsHeld() || actionShown() || speaking()) { calm = 0; return; }
      if ((calm += dt) >= (riddleDayState.wait ?? RIDDLE_DAY_WAIT_S)) offer(today);
    },
    state: () => {
      const today = riddleDayToday();
      return { today, due: riddleDayDue(g.save, today), open, playing, held: riddleDayState.held, mark: g.save.riddleDay ?? null, solved, withdrawn };
    },
  };
  installed.set(g, api);
  return api;
}
