/**
 * The orders of the building on «Моя галявина» (LEARN-45, ./tasks/jobs.ts): on the glade, on a screen that is hers, the
 * cat offers an order - «Є замовлення! Порахуєш, скільки треба?» - on the card of a choice (src/ui/choice-card.ts).
 * «Так!» opens it on the panel (the card of a funny word problem, the cat's question `t_riddle`); solved, it is recorded
 * to «Задачі» and owes a card of a gift of the first world's pieces (./gift-card.ts; the lead's decision of 2026-12-06:
 * the look of the glade is the first world's), with the cat's praise. One order a visit to the glade: ✕, or the order
 * closed, leaves the next to the next visit; at most `JOBS_A_DAY` solved a day. A card taken away because the screen is
 * no longer hers is offered again at the next calm moment. Nothing is lost by an order not taken or not solved.
 *
 * A task of her own plot (./tasks/plot-jobs.ts) comes in place of an order whenever her plot holds one: its numbers are
 * hers, and solved, it changes the glade by the place's handler (./glade-plot.ts) - before the card of the gift, which
 * stays. A new glade holds none: the orders then.
 *
 * Вушко settled on the glade (src/worlds/glade/ask-rules.ts, through the same seam): the nameless order comes no more. His
 * ask when one is due - the same card with him, the picture of what he asks for and how many, his ask in the cat's voice;
 * its count (./tasks/ask-jobs.ts) solved, the ask is hers to build, and the rest is as an order's. None due - a task of
 * her plot if it holds one, else nothing.
 *
 * Only at the glade: it is the only place of the orders. The day's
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
import { dayKey } from './playtime';
import { calmScreen } from './say-later';
import { offers } from './offers';
import { levelFor, recordTask } from './skills';
import { jobOf } from './tasks/jobs';
import { capsOf } from './tasks/number-cap';
import { plotJobOf, plotNow, type PlotDo, type PlotTask } from './tasks/plot-jobs';
import { askJobOf } from './tasks/ask-jobs';
import { ASK_PIECE, plotOf, type AskKind, type RabbitAsk } from './glade-plot';
import { iconOf } from './build/icons';
import { YARD } from './gifts';
import { answerOf, showTask } from './taskviews/panel';

/** The place of the orders (its world's id: named here, a value import of the registry would bring every world along). */
export const JOB_PLACE = 'glade';
/**
 * The pieces the card of a solved order offers: a piece of the yard first (the customer's «второй» of 2026-12-11), then
 * the first world's - the look of the glade is the first world's (./gifts.ts YARD).
 */
export const JOB_GIFTS_OF = YARD;
/** The orders solved a day at most. */
export const JOBS_A_DAY = 3;
/** The seconds of game time the screen stays calm before the card comes: not the moment she arrives. */
export const JOB_WAIT_S = 8;
/** The card: its box, who asks, its ✕ (src/ui/choice-card.ts). */
export const JOB_CARD = { id: 'jobCard', who: '🐱', cls: 'job-card', closeId: 'jobNo' } as const;

/** The cat's word of the change a task of her plot made (the customer's «ок, взять последний вариант» of 2026-12-07). */
const DONE_LINE = { plant: 'glade_garden_planted', seeds: 'glade_garden_seeds', treat: 'glade_garden_treat' } as const;

/** What Вушко asks for, on his card: the picture of the piece (the carrot and the house - their signs) and how many. */
export const askPicture = ({ kind, n }: { kind: AskKind; n: number }): string => {
  const piece = ASK_PIECE[kind];
  return `${piece ? `<img src="${iconOf(piece)}" alt="" draggable="false">` : `<span class="ic">${kind === 'carrot' ? '🥕' : '🏠'}</span>`}<span>×${n}</span>`;
};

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
  state(): {
    today: string; solvedToday: number; offered: boolean; open: boolean; playing: boolean; held: boolean; solved: number; declined: number; withdrawn: number; last: string | null;
    /** What Вушко asked for on the last card (none - no ask of his). */
    ask: AskKind | null;
    /** The change the last task of her plot asked for, and how many the place did (none - an order of ./tasks/jobs.ts). */
    change: (PlotDo & { done: number }) | null;
  };
}

const installed = new WeakMap<Game, Jobs>();
/** The orders, once installed (src/main.ts); the loop updates them (src/game/loop.ts). */
export const jobsOf = (g: Game): Jobs | undefined => installed.get(g);

export function installJobs(g: Game): Jobs {
  let calm = 0, open = false, playing = false, offered = false, world = '', actionsAt = '';
  let solved = 0, declined = 0, withdrawn = 0, last: string | null = null, change: (PlotDo & { done: number }) | null = null;
  const ws = () => g.ws as unknown as Record<string, unknown>;

  // a task of her own plot when it holds one (the customer's «да, делаем 2…» of 2026-12-07), else an order: drawn as the
  // card comes, so that the cat's line offers what it is
  let own: PlotTask | null = null, ask: RabbitAsk | null = null;
  /** False - nothing to offer now (Вушко has settled: no order without him). */
  const draw = () => {
    const place = plotOf(g), rabbit = place?.rabbit(jobsToday()) ?? null;
    ask = rabbit?.due ?? null;
    own = place && !ask ? plotJobOf(levelFor(g.save, 'problems'), plotNow(g.save, place.pets()), g.rng, last, capsOf(g.save)) : null;
    return !rabbit || !!ask || !!own;
  };

  const play = async () => {
    const s = g.save, place = plotOf(g), level = levelFor(s, 'problems'), take = ask?.begin();
    const spec = ask ? askJobOf(ask.kind, level, g.rng, capsOf(s)) : own?.spec ?? jobOf(level, g.rng, capsOf(s));
    last = spec.body.id; change = null;
    const res = await g.task(() => showTask(spec, g.hooksFor('🐱')));
    g.plan.done(spec, res);
    if (!res.solved) return;                         // closed: nothing recorded, nothing lost
    recordTask(s, 'problems', res.wrong, res.helped === true, { type: 'riddle', ...answerOf(res) });
    jobSolved(ws(), jobsToday());
    solved++;
    // the ask is hers now; a carrot asked for and none in her store - a seed of one from the cat
    take?.();
    const does: PlotDo | undefined = ask?.kind === 'carrot' && !plotNow(s, []).crops.carrot ? { kind: 'seeds', n: 1, plant: 'carrot' } : own?.change;
    // the right answer changes the glade: what the question asked, only added (src/game/glade-plot.ts)
    if (does && place) {
      change = { ...does, done: place.reward(does.kind, does.n, { plant: does.plant, who: does.who }).done };
      void g.speech.line(DONE_LINE[does.kind], 'hint', 6000);
    }
    giftsOf(g)?.owe(JOB_GIFTS_OF);
    g.persist();
    if (!change) void g.praise();
  };

  const offer = () => {
    offered = true; open = true; actionsAt = actionsNow(); offers.took('card');
    void g.speech.line(ask ? `glade_ask_${ask.kind}` : own ? 'glade_garden_offer' : 'glade_order_offer', 'hint', 6000);
    void chooseOne(ask ? { ...JOB_CARD, who: '🐰', what: askPicture(ask) } : JOB_CARD, [{ id: 'jobYes', icon: '🔨', text: t('dare_yes') }]).then(async (i) => {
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
      const due = !playing && !offered && !jobsState.held && offers.may('card') && g.worldId === JOB_PLACE && g.started()
        && jobsSolved(ws(), jobsToday()) < JOBS_A_DAY;
      if (!due || !calmScreen(g, canMove) || cardsBusy() || cardsHeld() || actionShown() || speaking()) { calm = 0; return; }
      if ((calm += dt) >= (jobsState.wait ?? JOB_WAIT_S)) { if (draw()) offer(); else calm = 0; }
    },
    state: () => {
      const today = jobsToday();
      return { today, solvedToday: jobsSolved(ws(), today), offered, open, playing, held: jobsState.held, solved, declined, withdrawn, last, ask: ask?.kind ?? null, change };
    },
  };
  installed.set(g, api);
  return api;
}
