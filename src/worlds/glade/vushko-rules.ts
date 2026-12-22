import { cropsOf } from './harvest';
import { ASKS } from './ask-list';

/**
 * Вушко, the rabbit of «Моя галявина» and of the game's book (the customer's «ок, делаем так» of 2026-12-21 to the lead's
 * table; «имена детей в игре не появляются - героев это не касается»): the rabbit of the glade (the carrot's guest, or the
 * one moved with the first world's bed, ./early-move.ts) comes a step nearer on each day of her visits, as in the book
 * («кожен день на крок ближче»). Four steps:
 *   1 - by the wicket, behind a burdock: shy, he hides as she comes near (only his ears show);
 *   2 - by the plot's front row: he stays as she comes;
 *   3 - glowing tracks lead to a burdock by his place; under it his gift, a few carrots for her store;
 *   4 - his own burrow under the burdock by the plot, clover at its door: he lives there; a tap - his hop of joy.
 * The place keeps `vushko = { step, day, gift? }` (optional): `day` the day of the step's start (YYYY-MM-DD, the order of
 * its text is the order of the days, as the beds' - ./plot-rules.ts growBeds), `gift` - the carrots taken. A step only on
 * a later day than the last one's start (clocks put back give none and take nothing); the third waits for its gift to be
 * taken. Settled, he asks for things (`ask`, ./ask-rules.ts). Pure: tested alone (./vushko-rules.test.ts).
 */
export type VushkoStep = 1 | 2 | 3 | 4;
/**
 * What he asked for: `n` asks done (his things by the burrow), `day` the day of the last one done (the first ask not done
 * yet - of his last step); `on` - the next is hers now, `base` - how many of its pieces she had then (none for the carrot).
 */
export interface AskState { n: number; day: string; on?: true; base?: number }
export interface VushkoState { step: VushkoStep; day: string; gift?: true; ask?: AskState }
export const VUSHKO_LAST: VushkoStep = 4;
/** The carrots of his gift. */
export const GIFT_CARROTS = 3;

/** Where he sits at each step (m, the place's ground; off the plot, the wicket and the way, ./layout.ts kept). */
export const VUSHKO_AT: Record<VushkoStep, { x: number; z: number }> = {
  1: { x: 3.1, z: 6.6 },
  2: { x: -2.3, z: 0.2 },
  3: { x: 6.5, z: -3 },
  4: { x: 6.5, z: -3 },
};
/** The burdock he hides behind at the first step, and the one of his burrow (third and fourth). */
export const BURDOCK_AT: Record<VushkoStep, { x: number; z: number } | null> = {
  1: { x: 3.9, z: 7.4 },
  2: null,
  3: { x: 7.3, z: -2.2 },
  4: { x: 7.3, z: -2.2 },
};
/** The glowing tracks of the third step: from where she comes in towards his burdock. */
export const TRACKS_FROM = { x: 1.6, z: 4.6 }, TRACKS_TO = { x: 6.8, z: -1.6 };
/** Near one of his places or burdocks (with a margin `m`): nothing tall of the meadow's look grows there (./index.ts). */
export const nearVushko = (x: number, z: number, m = 0): boolean =>
  [...Object.values(VUSHKO_AT), ...Object.values(BURDOCK_AT)].some((p) => !!p && Math.hypot(x - p.x, z - p.z) < 1.2 + m);
/** m: at the first step he hides with her this near. */
export const SHY_R = 3.2;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const count = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
/** His asks read through: a damaged field is dropped alone, his step stays; a damaged mark of the one that is hers - the mark. */
function mendAsk(v: Partial<VushkoState>): void {
  const a = v.ask as Partial<AskState> | undefined;
  if (a === undefined) return;
  if (!a || typeof a !== 'object' || !count(a.n) || a.n > ASKS.length || typeof a.day !== 'string' || !DAY.test(a.day)) { delete v.ask; return; }
  // a piece asked for with no count of those she had: not known what is new - the ask comes again
  const counted = a.n < ASKS.length && ASKS[a.n].kind !== 'carrot';
  if (a.on !== true || (counted && !count(a.base))) delete a.on;
  if (!a.on || !counted) delete a.base;
}
/** The place's Вушко, read through: a damaged field reads as none (and is dropped). */
export function vushkoOf(ws: Record<string, unknown>): VushkoState | null {
  const v = ws.vushko as Partial<VushkoState> | undefined;
  if (v && typeof v === 'object' && [1, 2, 3, 4].includes(v.step as number) && typeof v.day === 'string' && DAY.test(v.day)) {
    if (v.gift !== undefined && v.gift !== true) delete v.gift;
    mendAsk(v);
    return v as VushkoState;
  }
  if (v !== undefined) delete ws.vushko;
  return null;
}

/**
 * Her visit on `today` with the rabbit among the place's guests (`rabbit`): his story begins, or he comes a step nearer.
 * The step he is at now; null - no rabbit, no story. `moved` - begun or a step made now (written into `ws`).
 */
export function vushkoVisit(ws: Record<string, unknown>, rabbit: boolean, today: string): { step: VushkoStep; moved: boolean } | null {
  const v = vushkoOf(ws);
  if (!v) {
    if (!rabbit) return null;
    ws.vushko = { step: 1, day: today } satisfies VushkoState;
    return { step: 1, moved: true };
  }
  if (today > v.day && v.step < VUSHKO_LAST && (v.step !== 3 || v.gift)) {
    v.step = (v.step + 1) as VushkoStep; v.day = today;
    return { step: v.step, moved: true };
  }
  return { step: v.step, moved: false };
}

/** Whether his gift lies under the burdock now: the third step, not taken yet. */
export const giftWaits = (ws: Record<string, unknown>): boolean => { const v = vushkoOf(ws); return !!v && v.step === 3 && !v.gift; };

/** She takes his gift: GIFT_CARROTS carrots into the store, marked taken. False - none waits (nothing changes). */
export function takeGift(ws: Record<string, unknown>): boolean {
  if (!giftWaits(ws)) return false;
  const v = vushkoOf(ws)!, crops = cropsOf(ws);
  crops.carrot = (crops.carrot ?? 0) + GIFT_CARROTS;
  v.gift = true;
  return true;
}
