/**
 * While the resident she has talked to is still being heard (the customer 2026-12-16: «при разговорах с героями продолжает
 * светиться кнопка Привет»), its talk button is not there: a line of Pip's hello or a last «Дякую» sounds with her free to move,
 * and the button asking for another hello would hang over it. It comes back when the line ends, when she walks away and
 * returns (the spot leaves `talked`, src/game/player.ts), or at the latest QUIET_MAX_MS after she was free in the line: a
 * long speech is no longer waited out, the button must not stay away for good.
 */

/** ms the button waits for the line to end at most. */
export const QUIET_MAX_MS = 4000;

export function createTalkQuiet() {
  let since: number | null = null;
  return {
    /**
     * Whether the talk buttons of the residents talked to are held back now: one is within reach (`talkedNear`), a line is
     * heard (`speaking`) and the wait has not passed. A call each frame.
     */
    hides(talkedNear: boolean, speaking: boolean, now: number): boolean {
      if (!talkedNear || !speaking) { since = null; return false; }
      since ??= now;
      return now - since < QUIET_MAX_MS;
    },
  };
}
