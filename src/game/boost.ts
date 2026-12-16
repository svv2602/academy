import { BOOST } from '../core/tuning';
import type { Save } from '../core/save';
import { tellOnce } from './pip-told';

/**
 * The boost's star (A5a): the one writer of the stars besides addStars, buy, buyFind and takeWings - it refuses first when
 * there is no star, so a count never goes below nought and nothing is ever taken for a mistake.
 */
export function takeBoost(s: Save): boolean {
  if (s.stars < 1) return false;
  s.stars -= 1;
  return true;
}

/** The boost of a game: how many seconds of what was paid are left. */
export interface Boost {
  /** One frame: whether she runs boosted now. `wants` - the key is held and she goes in the open; `paid` - a star was just paid (the HUD). */
  step(dt: number, wants: boolean, s: Save, paid: () => void, free?: boolean): boolean;
  /** Paid seconds left. */
  readonly left: number;
}

export function createBoost(): Boost {
  let left = 0;
  return {
    get left() { return left; },
    step(dt, wants, s, paid, free = false) {
      if (!wants) return false;
      if (free) return true;               // the catch-up with the cat (./cat-race.ts): what was paid for waits
      if (left <= 0) {
        if (!takeBoost(s)) return false;     // no star: she runs as always, nothing is said
        left = BOOST.secPerStar; paid();
      }
      left -= dt;
      return true;
    },
  };
}

/** Stars she has when the cat speaks of the boost (A5a: «після перших 10 зібраних зірок»). */
export const BOOST_TOLD_AT = 10;

/**
 * The cat's word of the boost - once a game, once she has ten stars, when nothing sounds and nothing is on: «Хочеш швидше?
 * Тримай блискавку!» It is a calling word of the guard of offers (./offers.ts): held while a story or a card has the window,
 * and marked told only when it really starts.
 */
export function tellBoost(g: { save: Save; speech: { later: (key: never, hold?: number, o?: { life?: number; offer?: 'word' | 'world'; then?: (said: boolean) => void }) => void }; persist: () => void }, canMove: boolean): void {
  const s = g.save;
  // told once a game, kept with the other words said once (save.pip.told); written as said only when it really starts
  if (!canMove || !s || s.pip?.told?.includes('cat_boost') || s.stars < BOOST_TOLD_AT) return;
  g.speech.later('cat_boost' as never, 3000, { life: 30, offer: 'word', then: (said) => { if (said && s.pip && tellOnce(s, 'cat_boost')) g.persist(); } });
}
