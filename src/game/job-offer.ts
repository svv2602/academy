/**
 * The orders of the building on «Моя галявина» (LEARN-45, ./tasks/jobs.ts): on the glade, on a screen that is hers, the
 * cat offers an order - «Є замовлення! Порахуєш, скільки треба?» - on the card of a choice (src/ui/choice-card.ts).
 * «Так!» opens it on the panel (the card of a funny word problem, the cat's question `t_riddle`); solved, it is recorded
 * to «Задачі» and owes a card of a gift of the first world's pieces (./gift-card.ts; the lead's decision of 2026-12-06:
 * the look of the glade is the first world's), with the cat's praise. One order a visit to the glade: ✕, or the order
 * closed, leaves the next to the next visit; at most `JOBS_A_DAY` solved a day. A card taken away because the screen is
 * no longer hers is offered again at the next calm moment. Nothing is lost by an order not taken or not solved.
 *
 * Only while the glade is open in this game (src/game/glade-flag.ts): it is the only place of the orders. The day's
 * count lies in the place's own state, `worlds.glade.jobs = { day, n }` - an optional field of the place, unknown to
 * src/core/save.ts; a damaged one is none, a day later than today (the clock turned back) gives no more that day.
 *
 * `jobsState` is the walkthrough's lever (window.__game.jobs, ?debug only, src/game/debug.ts): under ?debug the orders
 * are held until the walkthrough lets them go, or a card would come into the blocks of the building; `day` - the day the
 * game takes as today; `wait` - the seconds of a calm screen before the card.
 */
import { speaking } from '../core/voice';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, withdrawCard } from '../ui/choice-card';
import { t } from '../ui/strings';
import type { Game } from './context';
import { giftsOf } from './gift-card';
import { gladeOpen } from './glade-flag';
import { dayKey } from './playtime';
import { calmScreen } from './say-later';
import { levelFor, recordTask } from './skills';
import { jobOf } from './tasks/jobs';
import { answerOf, showTask } from './taskviews/panel';

/** The place of the orders (its world's id: named here, a value import of the registry would bring every world along). */
export const JOB_PLACE = 'glade';
/** The world whose pieces the card of a solved order offers: the look of the glade is the first world's. */
export const JOB_GIFTS_OF = 'fairy';
/** The orders solved a day at most. */
export const JOBS_A_DAY = 3;
/** The seconds of game time the screen stays calm before the card comes: not the moment she arrives. */
export const JOB_WAIT_S = 8;
/** The card: its box, who asks, its ✕ (src/ui/choice-card.ts). */
export const JOB_CARD = { id: 'jobCard', who: '🐱', cls: 'job-card', closeId: 'jobNo' } as const;

/** The walkthrough's lever; the game never pulls it. */
export const jobsState: { held: boolean; day: string | null; wait: number | null } = { held: false, day: null, wait: null };
/** Today as the orders read it: the local date, or the day the walkthrough set. */
export const jobsToday = (now = Date.now()): string => jobsState.day ?? dayKey(new Date(now));

/** The orders solved on `day`, by the place's state: a damaged count is none; a day later than `day` (the clock back) - all of them. */
export function jobsSolved(ws: Readonly<Record<string, unknown>>, day: string): number {
  const j = ws.jobs as { day?: unknown; n?: unknown } | undefined;
  if (!j || typeof j !== 'object' || typeof j.day !== 'string') return 0;
  if (j.day > day) return JOBS_A_DAY;
  return j.day === day && Number.isInteger(j.n) && (j.n as number) > 0 ? Math.min(j.n as number, JOBS_A_DAY) : 0;
}
/** One more order solved on `day`. */
export function jobSolved(ws: Record<string, unknown>, day: string): void {
  ws.jobs = { day, n: jobsSolved(ws, day) + 1 };
}

export interface Jobs {
  update(dt: number, canMove: boolean): void;
  /** What the walkthrough reads (?debug). */
  state(): { today: string; solvedToday: number; offered: boolean; open: boolean; playing: boolean; held: boolean; solved: number; declined: number; withdrawn: number; last: string | null };
}

const installed = new WeakMap<Game, Jobs>();
/** The orders, once installed (src/main.ts); the loop updates them (src/game/loop.ts). */
export const jobsOf = (g: Game): Jobs | undefined => installed.get(g);

export function installJobs(g: Game): Jobs {
  let calm = 0, open = false, playing = false, offered = false, world = '', actionsAt = '';
  let solved = 0, declined = 0, withdrawn = 0, last: string | null = null;
  const ws = () => g.ws as unknown as Record<string, unknown>;

  const play = async () => {
    const s = g.save, spec = jobOf(levelFor(s, 'problems'), g.rng);
    last = spec.body.id;
    const res = await g.task(() => showTask(spec, g.hooksFor('🐱')));
    g.plan.done(spec, res);
    if (!res.solved) return;                         // closed: nothing recorded, nothing lost
    recordTask(s, 'problems', res.wrong, res.helped === true, { type: 'riddle', ...answerOf(res) });
    jobSolved(ws(), jobsToday());
    solved++;
    giftsOf(g)?.owe(JOB_GIFTS_OF);
    g.persist();
    void g.praise();
  };

  const offer = () => {
    offered = true; open = true; actionsAt = actionsNow();
    void g.speech.line('glade_order_offer', 'hint', 6000);
    void chooseOne(JOB_CARD, [{ id: 'jobYes', icon: '🔨', text: t('dare_yes') }]).then(async (i) => {
      open = false; calm = 0;
      if (i === -2) { withdrawn++; offered = false; return; }       // taken away: offered again at the next calm moment
      if (i < 0) { declined++; return; }                             // ✕: the next order at the next visit
      playing = true;
      try { await play(); } finally { playing = false; }
    });
  };

  const api: Jobs = {
    update(dt, canMove) {
      if (g.worldId !== world) { world = g.worldId; offered = false; calm = 0; }      // a new visit
      // the card only on a screen that is hers: a book, a shop, a task, the building or a scene over it, another card
      // due, the action button come or gone - taken away with nothing picked
      if (open) {
        if (!calmScreen(g, canMove) || actionsNow() !== actionsAt || cardsHeld(JOB_CARD.id)) withdrawCard(JOB_CARD.id);
        return;
      }
      const due = !playing && !offered && !jobsState.held && g.worldId === JOB_PLACE && gladeOpen() && g.started()
        && jobsSolved(ws(), jobsToday()) < JOBS_A_DAY;
      if (!due || !calmScreen(g, canMove) || cardsBusy() || cardsHeld() || actionShown() || speaking()) { calm = 0; return; }
      if ((calm += dt) >= (jobsState.wait ?? JOB_WAIT_S)) offer();
    },
    state: () => {
      const today = jobsToday();
      return { today, solvedToday: jobsSolved(ws(), today), offered, open, playing, held: jobsState.held, solved, declined, withdrawn, last };
    },
  };
  installed.set(g, api);
  return api;
}
