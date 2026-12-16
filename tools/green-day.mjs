/**
 * The day of a green addition or subtraction star (the one a game of motion plays), searched in the page: a page function,
 * handed to `g(greenSumDay, '2029-11')`. The stars of a day are set at the next frame, and none while the lever holds them,
 * so the lever is released and a few frames pass per day. Returns the day's date or null; the day stays set.
 * Self-contained: it is serialised into the page.
 */
export async function greenSumDay(month) {
  __game.mystery.release();
  const frames = (n) => new Promise((r) => { const f = (i) => (i ? requestAnimationFrame(() => f(i - 1)) : r()); f(n); });
  // the day is counted from the date alone (a lever of the game); one day is set and read, the frames of the others are saved
  const named = __game.mystery.greenSumDay?.(month);
  if (named) {
    __game.mystery.day(named); await frames(3);
    if (__game.mystery.today.some((s) => s.kind === 'green' && ['add', 'sub'].includes(s.step) && !s.solved)) return named;
  }
  for (let d = 1; d <= 28; d++) {
    const k = `${month}-${String(d).padStart(2, '0')}`; __game.mystery.day(k);
    await frames(3);
    if (__game.mystery.today.some((s) => s.kind === 'green' && ['add', 'sub'].includes(s.step) && !s.solved)) return k;
  }
  return null;
}
