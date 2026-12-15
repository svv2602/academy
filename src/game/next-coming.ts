/**
 * A game a resident offers by itself once its chain is done waits for her next coming when the chain ends right by
 * it: its last task is the resident's own, she stands there, and the game began at once (the customer's word of
 * 2026-12-15 on the first world's hide-and-seek: it belongs to the next coming). A chain done before the visit offers as
 * she comes, as before; nothing is saved - after a reload she is not by the resident. The worlds' own files use it.
 */
export interface Seen { was: boolean | null }
export const seenNothing = (): Seen => ({ was: null });

/**
 * True on the frame the game becomes due while she is `near` (its place is within the distance that re-arms it): the
 * caller disarms its offer, and arms it again once she is that far, as after a game played. `seen` keeps the last frame.
 */
export function dueHere(seen: Seen, due: boolean, near: boolean): boolean {
  const now = seen.was === false && due && near;
  seen.was = due;
  return now;
}
