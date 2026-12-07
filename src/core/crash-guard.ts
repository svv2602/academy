/**
 * The tab that fell while a world was built (the customer's «ок» of 2026-12-07 ≈23:18; the idea of abyssal-garden): while
 * a world is built - the first one at the launch, every one travelled to - a mark lies in localStorage, and it is taken
 * away GUARD_S seconds of play after the world is ready and she plays in it, or as the page goes away (`pagehide`) or
 * hides. A tab whose page was killed (a phone out of memory) sends neither: the mark is still there at the next launch,
 * and the game starts one quality tier lower and keeps it, as when it lowers it by itself (src/core/quality.ts). The
 * start watchdog's reload (index.html) is a `pagehide`, so it is never taken for a fall.
 */
import type { StartTier, Tier } from './quality';

export const LOADING_KEY = 'amw-loading';
/** s of play in a ready world after which the build of it did not fell the tab. */
export const GUARD_S = 10;
/** A mark older than this (ms) is not of the launch before: it is thrown away. */
export const STALE_MS = 24 * 3600_000;

export interface LoadingMark { world: string; tier: number; at: number }

/** The mark as stored, or null - none, damaged, or of an unknown shape. */
export function readMark(text: string | null): LoadingMark | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as Partial<LoadingMark>;
    return typeof m.world === 'string' && typeof m.tier === 'number' && typeof m.at === 'number' ? { world: m.world, tier: m.tier, at: m.at } : null;
  } catch { return null; }
}

/**
 * The tier to start with after the mark of the launch before (`mark`, null - none): a fall lowers the tier the game keeps
 * by itself one step (never under 0; a raise the launch would try is not tried). A tier fixed by `?q=` or by the parent
 * is left alone; a stale mark is no fall. `fell` - the launch before fell.
 */
export function crashTier(start: StartTier, saved: unknown, mark: LoadingMark | null, now: number): { tier: Tier; fell: boolean } {
  const fell = !!mark && now - mark.at >= 0 && now - mark.at < STALE_MS;
  if (!fell || start.by !== 'saved') return { tier: start.tier, fell };
  const kept = (saved === 0 || saved === 1 || saved === 2 ? saved : start.tier) as Tier;
  return { tier: Math.max(0, Math.min(start.tier, kept) - 1) as Tier, fell };
}

/** The guard of the game: marks a build, counts the play after it, takes the mark away. */
export const loadingGuard = {
  /** A build is on, or done and not yet played GUARD_S. */
  pending: false,
  /** The world built is ready (the frame open, the start screen or the world itself). */
  ready: false,
  /** s played in the ready world. */
  played: 0,
  store: ((): Storage | null => { try { return localStorage; } catch { return null; } })(),
  /** A world is being built now. */
  mark(world: string, tier: number, now = Date.now()) {
    this.pending = true; this.ready = false; this.played = 0;
    try { this.store?.setItem(LOADING_KEY, JSON.stringify({ world, tier, at: now })); } catch { /* ignore */ }
  },
  /** The world is built and shown. */
  done() { if (this.pending) this.ready = true; },
  /** The mark taken away: played long enough, or the page goes away by itself. */
  clear() {
    this.pending = false; this.ready = false; this.played = 0;
    try { this.store?.removeItem(LOADING_KEY); } catch { /* ignore */ }
  },
  /** A frame: `dt` s of play counted once the world is ready and she plays (`playing`). */
  tick(dt: number, playing: boolean) {
    if (!this.pending || !this.ready || !playing) return;
    this.played += dt;
    if (this.played >= GUARD_S) this.clear();
  },
  /** The mark of the launch before, read once at the start (then the game marks its own build). */
  read(): LoadingMark | null {
    try { return readMark(this.store?.getItem(LOADING_KEY) ?? null); } catch { return null; }
  },
};

/** The page going away or hiding takes the mark away: it did not fall (index.html's watchdog reloads through it too). */
export function watchLoading(target: Pick<Window, 'addEventListener'> = window, doc: Pick<Document, 'addEventListener' | 'visibilityState'> = document) {
  target.addEventListener('pagehide', () => loadingGuard.clear());
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden') loadingGuard.clear(); });
}
