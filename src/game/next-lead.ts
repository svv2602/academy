/**
 * The way to the next friend after a shard (the lead of the first minutes, 2026-12-15): the rules apart from the game.
 * - The cat's «go on» after a shard is never lost to a quick «Привіт!»: the next conversation waits for its line to end
 *   (at most `GO_NEXT_WAIT_MS`), so it neither cuts the line off nor is told over.
 * - A resident whose shard is given and whom she has played with twice in a row is not offered a third game first:
 *   «Далі» (the way to the next friend) comes first, «Так!» second.
 */
export const GO_NEXT_WAIT_MS = 4000;
/** Games in a row with the same resident after which «Далі» stands first. */
export const NEXT_AFTER = 2;

export interface Streak { id: string | null; n: number }

/** The streak after one more game with `id`: another resident starts it again. */
export const bump = (s: Streak, id: string): Streak => (s.id === id ? { id, n: s.n + 1 } : { id, n: 1 });

/** Whether «Далі» goes first at `id`: she has played with it `NEXT_AFTER` times in a row and a friend is still to meet. */
export const nextFirst = (s: Streak, id: string, hasNext: boolean): boolean => hasNext && s.id === id && s.n >= NEXT_AFTER;

/** Waits for `line` to end, but no longer than `ms` (a line that never ends must not hold the conversation). */
export function heard(line: Promise<unknown> | null, ms: number = GO_NEXT_WAIT_MS): Promise<void> {
  if (!line) return Promise.resolve();
  return new Promise((done) => { const id = setTimeout(done, ms); void line.then(() => { clearTimeout(id); done(); }, () => { clearTimeout(id); done(); }); });
}

/**
 * Whether the cat says «а ще ось тобі знахідка» for a find a resident gave (the lead of the first minutes, 2026-12-15): once
 * a day, and when the kind is new to her (none of it in the stash) - not after every game.
 */
export const tellFind = (toldDay: string | undefined, today: string, hadKind: boolean): boolean => toldDay !== today || !hadKind;
