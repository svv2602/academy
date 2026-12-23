// A real press (a tap or a click) in the walkthroughs, with a limit that fits the slow CI runner and a failure that says
// what it saw. Playwright presses only after two still frames and waits for the page to take the event: on a runner with a
// frame in 1-3 s that takes tens of seconds, and its words for a press that did not come - "waiting for element to be
// visible, enabled and stable" - are the same for a slow machine and for a button that never stands still.
// CI 49906578460 (a task's cross, 15 s) and the publication 49992791341 (the book button of the update step, 30 s)
// both ran out of it on a runner twice as slow as the green one; the press stays a real one, only its wait is longer.
//
//   const press = pressWith(T, { touch });
//   await press(page, '#btnBook');                 // the limit of the button: 15 s, 60 s for a task's cross
//   await press(page, '#pUpdDo', { limit: SLOW_PRESS_MS });

/** ms (before T): an ordinary button of the game. */
export const PRESS_MS = 15000;
/** ms (before T): the cross of a task, and every press of the update step - the frames there are the heaviest. */
export const SLOW_PRESS_MS = 60000;
/** The crosses of a task's panel. */
export const CROSSES = ['#taskClose', '#answersClose'];

/** The limit of a press of `sel`, before T. */
export const limitOfPress = (sel) => (CROSSES.includes(sel) ? SLOW_PRESS_MS : PRESS_MS);

/**
 * What the page did for 5 s after a press that did not come: how many frames it drew and where the button stood in them -
 * one place is a slow machine, several are a button that moves. Never rejects; the words of a page that does not answer.
 */
export async function pressSeen(page, sel, T = (ms) => ms) {
  const silent = '- the page did not answer';
  const look = page.evaluate((s) => new Promise((done) => {
    const boxes = new Set();
    let frames = 0, on = true;
    const tick = () => {
      if (!on) return;
      const r = document.querySelector(s)?.getBoundingClientRect();
      frames++; boxes.add(r ? [r.x, r.y, r.width, r.height].map(Math.round).join(' ') : 'gone');
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(() => { on = false; done(`- in 5 s after it: ${frames} frames drawn, the button at ${[...boxes].slice(0, 4).join(' / ') || '?'}`); }, 5000); /* clock: log-time */
  }), sel).catch(() => silent);
  // an evaluate has no limit of its own: a page that answers nothing must not hold the failure back
  return Promise.race([look, page.waitForTimeout(T(20000)).then(() => silent)]); /* clock: stuck-guard */
}

/**
 * Whether the page took the press though the call ran out of its time: Playwright's log says the click (the tap) was done
 * and it was only waiting for navigations after it. «Грати» on a runner at less than a frame a second builds the world in
 * that wait: the button was pressed and gone, and the press was called failed (CI 51283841182). What the press brings is
 * waited for by its own check, as after any press.
 */
export const pressCame = (e) => /- (click|tap) action done/.test(String(e?.message ?? e));

/**
 * The press of a page: `press(page, selector, { limit })`, `limit` in ms before T (default: limitOfPress). On a failure
 * the error keeps Playwright's words and ends with what pressSeen saw; a press the page took is none (`pressCame`).
 */
export function pressWith(T, { touch = false } = {}) {
  return async (page, sel, { limit = limitOfPress(sel) } = {}) => {
    const timeout = T(limit); /* clock: input-event */
    try {
      return await (touch ? page.tap(sel, { timeout }) : page.click(sel, { timeout }));
    } catch (e) {
      if (pressCame(e)) return undefined;
      const seen = await pressSeen(page, sel, T);
      throw Object.assign(new Error(`${e.message}\n${seen}`), { cause: e });
    }
  };
}
