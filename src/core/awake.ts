/**
 * The screen kept on while a task is open (LEARN-15, the amendment of 2026-12-01). A phone turns its screen off after
 * half a minute without a touch - in the middle of a task a child is counting on her fingers; and a screen gone dark
 * hides the page, so the time of her answer could not be measured whole (src/game/answers.ts `paceOf`).
 *
 * Kept only while the task is open and the page is seen, and no longer than `max` ms from the task's showing: a phone
 * left lying with a task open goes dark as before. The browser lets the lock go by itself when the page is hidden, so it
 * is asked for again when the page comes back. No lock to be had (an old browser, a page without focus, the battery
 * saver) - nothing happens and nothing is said: no error, no warning, no rejection left unhandled.
 */

/** What is to be done about the lock now. */
export type AwakeStep = 'take' | 'drop' | 'keep';

/**
 * The step for this state: `open` - the task is still on screen, `hidden` - the page is not seen, `elapsed` - ms since
 * the task was shown, `held` - the lock is ours (or being asked for) now.
 */
export function awakeStep(s: { open: boolean; hidden: boolean; elapsed: number; held: boolean }, max: number): AwakeStep {
  const want = s.open && !s.hidden && s.elapsed < max;
  return want === s.held ? 'keep' : want ? 'take' : 'drop';
}

interface Lock { release(): Promise<void>; addEventListener(type: 'release', fn: () => void): void }
type LockSource = { request(type: 'screen'): Promise<Lock> } | undefined;

/** Keeps the screen on from now for `max` ms at most; the returned function lets it go (the task was answered or closed). */
export function keepAwake(max: number): () => void {
  const t0 = performance.now();
  let open = true, held = false, lock: Lock | null = null;
  const letGo = (l: Lock | null) => { try { void l?.release().catch(() => {}); } catch { /* gone already */ } };
  const drop = () => { held = false; const l = lock; lock = null; letGo(l); };
  const take = () => {
    held = true;
    let asked: Promise<Lock> | undefined;
    try { asked = (navigator as { wakeLock?: LockSource }).wakeLock?.request('screen'); } catch { /* not to be had */ }
    if (!asked) { held = false; return; }
    asked.then((l) => {
      // let go while it was being asked for, or asked for twice: this one is not wanted
      if (!held || lock) { letGo(l); return; }
      lock = l;
      l.addEventListener('release', () => { if (lock === l) { lock = null; held = false; } });   // the browser took it: the page was hidden
    }, () => { held = false; });
  };
  const step = () => {
    const what = awakeStep({ open, hidden: document.hidden, elapsed: performance.now() - t0, held }, max);
    if (what === 'take') take(); else if (what === 'drop') drop();
  };
  const timer = setTimeout(step, max);
  document.addEventListener('visibilitychange', step);
  step();
  return () => {
    if (!open) return;
    open = false; clearTimeout(timer); document.removeEventListener('visibilitychange', step);
    step();
  };
}
