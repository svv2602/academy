/**
 * The cat's card of a play of the day and its star (the trampoline of the Sweet Land, the leap of the sky; the catch-up
 * with the cat keeps its own copy of the same rule, src/game/cat-race.ts): the card comes by itself at a calm moment once
 * a day until she has played it, ✕ puts it off till tomorrow, the first prize of a day is 3 stars and no other. The mark
 * is `save.<key>` - { asked, paid, played } (src/core/save.ts CatRaceMark), nothing of it is a punishment or a count.
 */
import type { Save } from '../core/save';
import { speaking } from '../core/voice';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, withdrawCard, type Card } from '../ui/choice-card';
import type { Game } from './context';
import { offers } from './offers';
import { calmScreen } from './say-later';

/** The saves' marks of a play of the day. */
export type DailyKey = 'jelly' | 'leap' | 'dolphin';

/** The stars of the first prize of `day`; 0 - given already, or the clock turned back. Marks the play as played. */
export function dailyReward(s: Pick<Save, DailyKey>, key: DailyKey, day: string): number {
  const m = s[key] ?? {};
  s[key] = { ...m, played: true };
  if (m.paid !== undefined && m.paid >= day) return 0;
  s[key]!.paid = day;
  return 3;
}

/** Whether the cat still asks by itself: never played, not asked this day, a first request of a resident done. */
export function dailyAsks(s: Pick<Save, DailyKey>, key: DailyKey, day: string, helped: boolean): boolean {
  const m = s[key];
  return helped && !m?.played && !(m?.asked !== undefined && m.asked >= day);
}

export interface DailyCardOptions {
  key: DailyKey;
  card: Card;
  /** The id and the icon of the card's one button. */
  yesId: string;
  icon: string;
  /** The words of the one button of the card. */
  yes(): string;
  /** The cat's word on the card. */
  say(): void;
  /** The button taken: she goes to the play. */
  go(): void;
  /** The day now (the walkthrough's lever may turn it). */
  today(): string;
  /** s of a calm screen before the card (the walkthrough's lever may shorten it). */
  wait(): number;
}

/** The card of a play of the day: `update` once a frame, `open` - the card is up now. */
export function createDailyCard(g: Game, o: DailyCardOptions) {
  let open = false, calm = 0, actionsAt = '';
  const helped = () => Object.values(g.ws.quests).some((n) => (n ?? 0) > 0);
  const ask = () => {
    g.save[o.key] = { ...g.save[o.key], asked: o.today() };
    g.persist();
    open = true; actionsAt = actionsNow(); offers.took('card');
    o.say();
    void chooseOne(o.card, [{ id: o.yesId, icon: o.icon, text: o.yes() }]).then((i) => {
      open = false; calm = 0;
      if (i === -2) { delete g.save[o.key]?.asked; g.persist(); return; }   // taken away: asked again at the next calm moment
      if (i >= 0) o.go();
    });
  };
  return {
    get open() { return open; },
    /** `eligible`: the play's own part of the rule (not playing, near it, not held by the walkthrough). */
    update(dt: number, canMove: boolean, eligible: boolean) {
      if (open) {
        if (!calmScreen(g, canMove) || actionsNow() !== actionsAt || cardsHeld(o.card.id)) withdrawCard(o.card.id);
        return;
      }
      const due = eligible && helped() && offers.may('card') && dailyAsks(g.save, o.key, o.today(), helped());
      if (!due || !calmScreen(g, canMove) || cardsBusy() || cardsHeld() || actionShown() || speaking()) { calm = 0; return; }
      if ((calm += dt) >= o.wait()) ask();
    },
  };
}
