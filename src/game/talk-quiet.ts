/**
 * While the resident she has just talked to is still heard (the customer 2026-12-16: «при разговорах с героями продолжает
 * светиться кнопка Привет»), its talk button is not there: a line of Pip's hello or a last «Дякую» sounds with her free to
 * move, and the button asking for another hello would hang over it. One window per talk: it opens with the press of the talk
 * button (`arm`), holds the button while a line is heard once she is free, for QUIET_MAX_MS at most (a long speech is no
 * longer waited out, and a gap between two lines does not start the wait anew), and closes for good when the window ends, when
 * a task of the resident ends (✕ or solved: nothing more to say, the button is there at once, a press after the cross is not
 * lost on a hidden button) or when she walks out of its reach. The next press of the button opens a new window.
 */

/** ms the button waits for the line to end at most. */
export const QUIET_MAX_MS = 4000;

export function createTalkQuiet() {
  let armed = false, since: number | null = null;
  const close = () => { armed = false; since = null; };
  return {
    /** A talk button was pressed: its resident's lines hold the button once she is free. */
    arm() { armed = true; since = null; },
    /** A task of the resident ended: nothing more to wait for. */
    release: close,
    /**
     * Whether the talk buttons of the residents talked to are held back now. A call each frame: `near` - one of them is within
     * reach, `free` - she may move (not in a scene), `speaking` - a line is heard.
     */
    hides(near: boolean, free: boolean, speaking: boolean, now: number): boolean {
      if (!armed) return false;
      if (!near) { close(); return false; }
      if (!free || !speaking) return false;
      since ??= now;
      if (now - since >= QUIET_MAX_MS) { close(); return false; }
      return true;
    },
  };
}

/** The one of the game: the player arms and reads it, a task that ends lets it go (src/game/context.ts). */
export const talkQuiet = createTalkQuiet();
