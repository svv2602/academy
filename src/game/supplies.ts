/**
 * The potions of the worlds (decision of 2026-11-19, cut to four on 2026-12-15): what drinking one does to the save,
 * without a picture. She brews them in the cauldron (src/game/cauldron.ts), each one more in her stock (`save.supplies`);
 * a tap on its button drinks one (src/ui/supplies.ts) and its effect acts for a minute of play (`save.effects`, seconds
 * left). What an effect shows - the sparkles of its colour round her - is src/game/supplyfx.ts; what it opens is its
 * world's place (src/game/potion-place.ts).
 *
 * The rules: a minute each (EFFECT_SECONDS); the same potion again adds a minute, no more than EFFECT_MAX in all. The time
 * runs only while she can walk (src/game/loop.ts: no task, no break, no card, no scene, no change of world). Nothing here
 * gives an answer or skips a task. A stock or an effect of a potion that is gone (speed, jump, glow, funny, compass,
 * rainbow) stays in an old save, unread: it is not shown, not run down and not written over.
 */
import type { Save } from '../core/save';
import { stock, type PotionId } from './shop';

/** Seconds of play a potion acts. */
export const EFFECT_SECONDS = 60;
/** No more seconds of one effect than this, however many are drunk. */
export const EFFECT_MAX = 180;
/** What acts: the potions' effects, in the order of their buttons. */
export const EFFECT_IDS = ['bubbles', 'firefly', 'light', 'cloud'] as const;
export type EffectId = (typeof EFFECT_IDS)[number];

/** Why a potion is not drunk: none left, or its time is full. */
export type Refusal = 'none' | 'full';

/** The seconds left of an effect (none: 0). */
export function left(s: Save, e: EffectId): number {
  const n = s.effects?.[e];
  return typeof n === 'number' && n > 0 ? n : 0;
}

/** The effects acting now, in the order of EFFECT_IDS. */
export function acting(s: Save): EffectId[] {
  return EFFECT_IDS.filter((e) => left(s, e) > 0);
}

/** Why `id` would not be drunk now, or null when it would. */
export function refusal(s: Save, id: PotionId): Refusal | null {
  if (stock(s, id) === 0) return 'none';
  return left(s, id) >= EFFECT_MAX ? 'full' : null;
}

/**
 * Drinks one `id`: one less in her stock, a minute more of its effect (no more than EFFECT_MAX). Refused - the save as
 * it was - when `refusal` says why. The caller stores the save.
 */
export function drink(s: Save, id: PotionId): { effect: EffectId } | { refused: Refusal } {
  const why = refusal(s, id);
  if (why) return { refused: why };
  const n = stock(s, id) - 1;
  const supplies = { ...s.supplies };
  if (n > 0) supplies[id] = n; else delete supplies[id];
  s.supplies = supplies;
  s.effects = { ...s.effects, [id]: Math.min(EFFECT_MAX, left(s, id) + EFFECT_SECONDS) };
  return { effect: id };
}

/** `dt` seconds of play pass: every effect of ours loses them; returns the ones that ended now. The old ones stay as they are. */
export function tick(s: Save, dt: number): EffectId[] {
  if (!(dt > 0) || !s.effects) return [];
  const ended: EffectId[] = [];
  const next: Record<string, number> = { ...s.effects };
  for (const e of EFFECT_IDS) {
    const n = s.effects[e];
    if (typeof n !== 'number') continue;
    const rest = n - dt;
    if (rest > 0) next[e] = rest;
    else { delete next[e]; if (n > 0) ended.push(e); }
  }
  s.effects = next;
  return ended;
}
