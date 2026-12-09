import { daytimeSaidOf, type Save } from '../core/save';
import { dayKey } from './playtime';

/**
 * The cat's words of the time of day (C of the time of day; texts accepted with the plan, 2026-12-08): once a night, the
 * first quiet moment of the whole night, he yawns «Вже зоряно… Може, продовжимо завтра?» - a word, not a break: nothing
 * stops, as the break of PLAY-20 offers it; once a day, the first quiet moment of the whole morning, «Доброго ранку!».
 * Each is a word of an event (VOICE-17: `speech.later`, a quiet moment) that lasts while its time does (`still`): the
 * night or the morning over, it goes unsaid and is asked again next time. Said - the night or the day is written in
 * `save.daytimeSaid` (an optional field, no new version). Nothing with «always the day» (`save.daytime` 'day').
 *
 * Under ?debug the hour is pinned (noon, or the walkthrough's `__game.daytime.set`): there the words wait for the
 * walkthrough's `__game.daytime.words(true)`, so a picture of an hour never sets the cat talking.
 */
export const NIGHT_WORD = 'cat_night_yawn', MORNING_WORD = 'cat_good_morning';
export type DaytimeWord = typeof NIGHT_WORD | typeof MORNING_WORD;

/** What the save keeps: the night (the day of its evening) and the morning (its day) each word was said for. */
export interface DaytimeSaid { night?: string; morning?: string }

/** The night a moment belongs to, named by the day of its evening: before noon it is the night of the day before. */
export function nightOf(now: Date): string {
  if (now.getHours() >= 12) return dayKey(now);
  const d = new Date(now); d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/** The word due now, if any: the whole night or the whole morning, not said for this night or morning yet. */
export function dueWord(phase: { night: number; dawn: number }, said: DaytimeSaid | undefined, now: Date): DaytimeWord | null {
  if (phase.night >= 1 && said?.night !== nightOf(now)) return NIGHT_WORD;
  if (phase.dawn >= 1 && said?.morning !== dayKey(now)) return MORNING_WORD;
  return null;
}

/** The host the words need: the save, its writing, the time of day's state and the cat's queue of words. */
export interface WordsHost {
  save: Save;
  persist(): void;
  speech: { later(key: DaytimeWord, hold?: number, o?: { life?: number; still?: () => boolean; then?: (said: boolean) => void }): void };
}

/** The walkthrough's lever under ?debug: the words are let while the hour is pinned. */
export const daytimeWordsState = { let: false };

/**
 * Asks the due word once and waits for its answer (each frame, after the time of day's `apply`): `phase` - its state,
 * `pinned` - the hour pinned under ?debug (null on the clock), `always` - the parent's «always the day».
 */
export function createDaytimeWords(g: WordsHost, now: () => Date = () => new Date()) {
  let asked: DaytimeWord | null = null;
  return {
    tick(phase: { night: number; dawn: number }, pinned: number | null, always: boolean) {
      if (asked || always || (pinned !== null && !daytimeWordsState.let)) return;
      const key = dueWord(phase, g.save.daytimeSaid, now());
      if (!key) return;
      asked = key;
      const still = () => (key === NIGHT_WORD ? phase.night >= 1 : phase.dawn >= 1);
      g.speech.later(key, 1500, {
        life: Infinity, still,
        then: (said) => {
          asked = null;
          if (!said) return;
          const t = now(), was = daytimeSaidOf(g.save.daytimeSaid);
          g.save.daytimeSaid = key === NIGHT_WORD ? { ...was, night: nightOf(t) } : { ...was, morning: dayKey(t) };
          g.persist();
        },
      });
    },
  };
}
