import { say, sayLater, speaking, stopVoice, volume, willSay, type Priority, type Spoken } from '../core/audio';
import { ownVoice } from '../core/voice';
import { offers, type OfferKind } from './offers';
import { lang, voiceText, type Key, type SpokenKey } from '../ui/strings';
import { isQuestion } from './tasks/condition';
import { invited } from './invited';
import { bubble, bubbleEnglish } from '../ui/ui';
import { EN, VARIANTS } from '../s2/strings-en';
import { enVoice } from '../s2/types';
import { enSounding } from '../core/voice-en';
import type { ScreenAsk } from './tasks/types';

/** What the bubble says: the line, its priority and time, who says it and, when given, the text shown in its place. */
export interface Line {
  key: Key; pri: Priority; hold: number; speaker: string; text?: string;
  /** Shown, never said: the condition of a task the resident has invited her to (a tap on the bubble does not say a line again). */
  silent?: boolean;
}

/**
 * The general lines of who gives a task (the customer's «тексты ок, убирай «Ось тобі завдання!»» of 2026-12-11): a
 * character says them in its own voice, in turn; the cat says his one, and the question of a funny word problem.
 */
export const TASK_GO = ['task_go_1', 'task_go_2', 'task_go_3'] as const satisfies readonly SpokenKey[];
export const CAT_GO: SpokenKey = 'task_go_2';

/** ms after a skip in which a tap on the bubble does not say the line again (the second tap of a double tap). */
export const SKIP_CALM_MS = 1200;

export interface Speech {
  /** The line of the bubble, also after its timer has hidden it: what a tap on the bubble or on the cat says once more. */
  readonly shown: Line | null;
  caption(l: Line | null): void;
  /** Subtitle + voice. A line the planner turns away (core/audio.ts) leaves the bubble as it is: no text without its voice. */
  line(key: SpokenKey, pri: Priority, hold?: number, speaker?: string, text?: string): Spoken;
  /**
   * The cat's word of something that just happened (VOICE-17): a hint, with its subtitle, said now if the moment is
   * quiet and at the next quiet moment otherwise (src/core/voice.ts `sayLater`) - not turned away by a line that happens
   * to sound. `life`: s of game time it may wait (the queue's own when left out); `still`: a word of something
   * that lasts (a place she stands at) - it leaves the queue once this says no; `then(said)`: it started, or it was
   * dropped unsaid (waited too long, its subject ended, the world left) - a flag "told" belongs there.
   */
  later(key: SpokenKey, hold?: number, o?: { life?: number; still?: () => boolean; then?: (said: boolean) => void; offer?: Exclude<OfferKind, 'card' | 'gift'> }): void;
  /**
   * A task given (the customer's «делаем, старые удаляем» of 2026-12-11): its condition is read, not said - who gives it
   * says a general line (`TASK_GO`; the cat `CAT_GO`, a funny word problem's `t_riddle` when `riddle`). `cond`: the text
   * of the condition; `onPanel` - it is written on the task's panel, so the bubble shows the line said; else (a task in
   * the world) the bubble shows the condition itself, the one place to read it.
   */
  task(cond: string, pri: Priority, speaker?: string, onPanel?: boolean, riddle?: boolean): Spoken;
  /** The condition of the open task changed on its panel (watch → repeat): a bubble that shows it silently follows; any other bubble stays. */
  reword(text: string): void;
  muted(): boolean;
  /** A hint said with its subtitle; `text`: what the bubble shows in the place of the line's own text (a line read off it). */
  hintLine(key: SpokenKey, text?: string): Spoken;
  /**
   * The question of a task asked in English (./tasks/types.ts `ScreenAsk`): its text in the bubble, its English clips
   * said by the voice of English; the cat's voice and the synthesizer never get its text (it has no clip). A tap on the
   * bubble then says nothing again: the show has its own button for that.
   */
  screen(ask: ScreenAsk, speaker?: string): Promise<void>;
  /**
   * A tap on the bubble or Esc while a line sounds (the customer's «Esc + касание» of 2026-12-15: «текущая реплика
   * обрывается, разговор идёт к следующей»): the line stops, and whoever waits for its end goes on at once (a dialogue,
   * a scene, a task's question). Its bubble stays to be read, as its timer keeps it. True when a line was cut short.
   */
  skip(): boolean;
  /**
   * A tap on the bubble or on the cat (VOICE-08): the line is said again, with its own priority. Only while the voice
   * is silent - a repeat that cut "try again" off would bring the hint too early. Nothing is recorded.
   */
  repeat(): void;
  /**
   * A line of Pip (src/s2/strings-en.ts, Zephyr): the English and its translation in the bubble, its clip said by the voice
   * of English. Not the cat's: the cat's voice and the synthesizer never get it, a tap on the bubble says nothing again.
   */
  english(id: string, speaker?: string, hold?: number): Promise<void>;
  /** Whether any line is heard now: the cat's voice or a clip of Pip's English. */
  heard(): boolean;
}

/** The bubble and the spoken lines. A factory: nothing is created at import (see the WebGL2 check in main.ts). */
export function createSpeech(): Speech {
  let shown: Line | null = null;
  const caption = (l: Line | null) => {
    shown = l;
    if (!l) bubble(null);
    else bubble(l.key, l.hold, l.speaker, l.text);
  };
  const line = (key: SpokenKey, pri: Priority, hold = 0, speaker = '🐱', text?: string) => {
    if (willSay(pri)) caption({ key, pri, hold, speaker, text });
    return say(key, voiceText(key), pri, speaker);
  };
  /**
   * With the voice turned off in the parents' section (VOICE-09) the bubble is the only way to learn the question, so
   * it keeps the question of the task until the answer: a hint is then "said" (in silence, for its usual time) without
   * its subtitle, and the bubble with the question is not hidden by a timer. A tap on the bubble repeats the question.
   */
  // a character's general lines in turn (not the one said last), the same for every character
  let goTurn = 0;
  const task = (cond: string, pri: Priority, speaker = '🐱', onPanel = false, riddle = false) => {
    // the resident has just invited her in its own words: no general line over them, the condition is read (./invited.ts)
    // The bubble over the open task is not the greeting that came before it (it would read as a question again): it shows the
    // condition itself, silently - on the panel too, as for a task in the world; a funny word problem's long story stays on
    // the panel and the bubble shows its «Прочитай задачку і порахуй!».
    if (invited.said) {
      if (willSay(pri)) caption(riddle ? { key: 't_riddle', pri, hold: 0, speaker } : { key: CAT_GO, pri, hold: 0, speaker, text: cond, silent: true });
      return Promise.resolve() as Spoken;
    }
    const key: SpokenKey = ownVoice(speaker) ? TASK_GO[goTurn++ % TASK_GO.length] : riddle ? 't_riddle' : CAT_GO;
    return line(key, pri, 0, speaker, onPanel ? undefined : cond);
  };
  const reword = (text: string) => { if (shown?.silent && shown.key === CAT_GO) caption({ ...shown, text }); };
  // `offer`: the word is something the game says by itself (src/game/offers.ts) - it waits while the guard says no, and takes
  // the window only when it really starts
  const later = (key: SpokenKey, hold = 0, o: { life?: number; still?: () => boolean; then?: (said: boolean) => void; offer?: Exclude<OfferKind, 'card' | 'gift'> } = {}) => {
    const kind = o.offer;
    sayLater({
      id: key, life: o.life, still: o.still, may: kind ? () => offers.may(kind) : undefined,
      then: kind ? (said) => { if (said) offers.took(kind); o.then?.(said); } : o.then,
      start: () => { void line(key, 'hint', hold); },
    });
  };
  const muted = () => volume.voice === 0;
  const hintLine = (key: SpokenKey, text?: string) => (muted() ? say(key, voiceText(key), 'task') : line(key, 'task', 0, undefined, text));
  const screen = (ask: ScreenAsk, speaker = '📖') => {
    shown = null;
    bubble(ask.key, 0, speaker);
    return enVoice().say(ask.en);
  };
  // the moment of the last skip: a second tap of the same quick double tap does not say the line again at once
  let skippedAt = -Infinity;
  const skip = () => {
    if (!speaking()) return false;
    skippedAt = performance.now();
    stopVoice();
    return true;
  };
  const repeat = () => {
    // a question of a task shown in the bubble is read, never said (./tasks/condition.ts)
    if (!shown || shown.silent || speaking() || isQuestion(shown.key) || performance.now() - skippedAt < SKIP_CALM_MS) return;
    void line(shown.key as SpokenKey, shown.pri, shown.hold, shown.speaker, shown.text);
  };
  // `shown` is read through a getter: a copy taken here would stay at null for good (__game.line reads it too).
  // a set of variants (`pip_yes`): one of them chosen here, never the one said last, among those recorded - the bubble
  // shows the very line the voice says
  const lastOf = new Map<string, string>();
  const english = (name: string, speaker = '🐦', hold = 0) => {
    const set = VARIANTS.get(name);
    let id = name;
    if (set) {
      const fresh = set.filter((v) => v !== lastOf.get(name) && enVoice().has(v));
      id = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : set[0];
      lastOf.set(name, id);
    }
    const l = EN.get(id);
    shown = null;
    if (l) bubbleEnglish(l.text, l[lang], hold, speaker);
    return enVoice().say(id);
  };
  const heard = () => speaking() || enSounding();
  return { get shown() { return shown; }, caption, line, later, task, reword, muted, hintLine, screen, skip, repeat, english, heard };
}
