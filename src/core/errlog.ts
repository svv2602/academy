/**
 * The journal of errors (the customer's word of 2026-12-08: «оптимизацию сейчас», the order of 15:05 «2 - ок»): every
 * error the page did not catch (`error`) and every promise refused with no one to hear it (`unhandledrejection`) is kept
 * on the device - the last ERRLOG_MAX, in localStorage under ERRLOG_KEY - so that a parent can copy them from the parents'
 * section (src/ui/ui.ts, the view «Помилки») and send them. Each entry: the time, the message, the start of its stack, the
 * build (its commit) and the place she was in. Nothing of the save and no name: the message and the stack are the code's
 * own words, cut short. The same error again in a row only counts up (`n`).
 */

export const ERRLOG_KEY = 'amw-errors';
/** The entries kept, the newest last; the length of a message and of the start of a stack. */
export const ERRLOG_MAX = 20, MSG_MAX = 200, STACK_LINES = 4, STACK_MAX = 400;

export interface ErrEntry {
  /** When (ISO time of the device). */
  t: string;
  /** `error` or `rejection`. */
  k: 'error' | 'rejection';
  /** The message, cut to MSG_MAX. */
  m: string;
  /** The first STACK_LINES lines of its stack, cut to STACK_MAX; '' - none. */
  s: string;
  /** The build: the commit of its sources. */
  b: string;
  /** The place she was in ('' - before a world). */
  w: string;
  /** How many times in a row. */
  n: number;
}

/** The entries kept; a damaged record reads as none. */
export function errors(): ErrEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(ERRLOG_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((e): e is ErrEntry => !!e && typeof e.m === 'string' && typeof e.t === 'string') : [];
  } catch { return []; }
}

/** Puts an entry in the journal (the newest last, ERRLOG_MAX kept; the same as the last - its count up). */
export function record(k: ErrEntry['k'], what: unknown, build: string, world: string, now = new Date()): void {
  const err = what instanceof Error ? what : null;
  const m = (err ? `${err.name}: ${err.message}` : String(what ?? '')).slice(0, MSG_MAX);
  const s = (err?.stack ?? '').split('\n').slice(0, STACK_LINES).join('\n').slice(0, STACK_MAX);
  const list = errors(), last = list[list.length - 1];
  if (last && last.m === m && last.s === s && last.k === k) { last.n++; last.t = now.toISOString(); }
  else list.push({ t: now.toISOString(), k, m, s, b: build, w: world, n: 1 });
  try { localStorage.setItem(ERRLOG_KEY, JSON.stringify(list.slice(-ERRLOG_MAX))); } catch { /* full or closed: nothing to do */ }
}

/** The journal as text for the parent to copy: one block an entry, the newest first. */
export function errorsText(list = errors()): string {
  return [...list].reverse().map((e) => `${e.t} · ${e.k}${e.n > 1 ? ` ×${e.n}` : ''} · ${e.b} · ${e.w || '-'}\n${e.m}${e.s ? `\n${e.s}` : ''}`).join('\n\n');
}

/** Forgets the journal (the parent's «Очистити»). */
export function clearErrors(): void { try { localStorage.removeItem(ERRLOG_KEY); } catch { /* nothing */ } }

/** The place she is in now, as the frame sets it (src/game/loop.ts): an entry says where it happened. */
export const errPlace = { id: '' };

/** Listens to the page's errors from now on: `build` - the commit of the sources. */
export function installErrlog(build: string): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (e) => record('error', e.error ?? e.message, build, errPlace.id));
  window.addEventListener('unhandledrejection', (e) => record('rejection', e.reason, build, errPlace.id));
}
