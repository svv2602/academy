/**
 * The way to the next friend after a shard (the lead of the first minutes, 2026-12-15): the rules apart from the game.
 * - The cat's «go on» after a shard is never lost to a quick «Привіт!»: the conversation opens at once (a touch cuts a line off),
 *   the sparkles show at once, and the line stays owed and is said when the conversation is closed - unless it was heard to
 *   more than half.
 * - A resident whose shard is given and whom she has played with twice in a row is not offered a third game first:
 *   «Далі» (the way to the next friend) comes first, «Так!» second.
 */
/** Games in a row with the same resident after which «Далі» stands first. */
export const NEXT_AFTER = 2;

export interface Streak { id: string | null; n: number }

/** The streak after one more game with `id`: another resident starts it again. */
export const bump = (s: Streak, id: string): Streak => (s.id === id ? { id, n: s.n + 1 } : { id, n: 1 });

/** Whether «Далі» goes first at `id`: she has played with it `NEXT_AFTER` times in a row and a friend is still to meet. */
export const nextFirst = (s: Streak, id: string, hasNext: boolean): boolean => hasNext && s.id === id && s.n >= NEXT_AFTER;

/** ms the cat's «go on» lasts, about: heard to more than half, it is not said again. */
export const GO_NEXT_MS = 3000;

/** Whether the line that began at `startedAt` was heard to more than half by `now` (ms). */
export const heardHalf = (startedAt: number, now: number, length = GO_NEXT_MS): boolean => now - startedAt > length / 2;

/**
 * Whether the cat says «а ще ось тобі знахідка» for a find a resident gave (the lead of the first minutes, 2026-12-15): once
 * a day, and when the kind is new to her (none of it in the stash) - not after every game.
 */
export const tellFind = (toldDay: string | undefined, today: string, hadKind: boolean): boolean => toldDay !== today || !hadKind;
