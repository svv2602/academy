/**
 * The scrolls of the day (Season 2, step 3, part A; PLAY-42, docs/18-season-2-step3.md): once she has met Pip, a world
 * with places of reading (`readPlaces`, LEARN-40) has one or two scrolls a day. They lie at places of its mysterious
 * stars (./mystery.ts) where no star is that day, chosen by the day and the world - never by the game's randomness. A
 * scroll names a place (two on level 5 of `read`): on levels 1-2 she reads it and picks the picture of the place on the
 * panel (the show of "read it to the guest", a scroll's look); on 3-5 a signpost stands by the scroll and she walks to
 * the place it names (src/game/signpost-world.ts, the text of the scroll in place of the picture). Found - 3 ⭐, and it
 * does not come back that day; closed - it waits. Recorded to `read`.
 * The state is the world's, an optional field like `ws.mystery`: `ws.scrolls = { day, found }`, kept as the save keeps
 * every field it does not know (src/core/save.ts).
 */
import type { Save, WorldState } from '../core/save';
import { createRng, type Rng } from '../core/rng';
import { shuffle } from '../core/util';
import { scrollText, SCROLL_TEMPLATES, type ScrollText } from '../s2/scroll-texts';
import { dailyStars } from './mystery';
import { picturesAt, type TellSpec } from './tasks/tell';
import type { ReadKind, ReadPlace } from './worldtasks/signpost';
import type { Owned, Stop, WorldScope } from './scope';

/** The stars of a found scroll. */
export const SCROLL_REWARD = 3;
/** A world of fewer places of reading has no scrolls: a scroll of one place would need no reading. */
export const SCROLL_MIN_PLACES = 2;

/** A scroll of the day: its id (0, 1), the place of the stars it lies at, the place it names, and the next one (level 5). */
export interface Scroll { id: number; spot: number; place: string; then: string; template: number }
export interface ScrollState { day: string; found: number[] }
type ScrollWorld = WorldState & { scrolls?: ScrollState };
/** The save with the day the cat first told of a scroll (once a game: «Дивись, сувій!»). */
export type ScrollSave = Save & { scrollTold?: boolean };

/** Whether scrolls lie in the worlds: once she has met Pip (the notes and the scrolls are his world's way of reading). */
export const scrollsOn = (s: Pick<Save, 'pip'>) => s.pip?.met === true;

/**
 * The scrolls of `day` in world `worldId` of `spots` places of stars, `places` its places of reading: one or two, on
 * places with no star that day (gold or not, the stars keep their places), each naming a place and the one after it.
 */
export function dailyScrolls(worldId: string, day: string, spots: number, places: readonly ReadPlace[]): Scroll[] {
  if (places.length < SCROLL_MIN_PLACES) return [];
  const taken = new Set(dailyStars(worldId, day, spots).map((s) => s.spot));
  const rng = createRng(`scroll:${worldId}:${day}`);
  const free = shuffle(Array.from({ length: spots }, (_, i) => i).filter((i) => !taken.has(i)), rng);
  const n = Math.min(free.length, rng() < 0.5 ? 1 : 2);
  return Array.from({ length: n }, (_, id) => {
    const [place, then] = shuffle(places.map((p) => p.id), rng);
    return { id, spot: free[id], place, then, template: Math.floor(rng() * SCROLL_TEMPLATES) };
  });
}

/** The state of the scrolls of `day` in `ws`: a new day (or a damaged state) starts it anew, nothing found. */
export function scrollsOf(ws: WorldState, day: string): ScrollState {
  const w = ws as ScrollWorld, m = w.scrolls;
  if (m && typeof m === 'object' && m.day === day && Array.isArray(m.found)) return m;
  return (w.scrolls = { day, found: [] });
}

/** The text of `scroll` read on `level`: one place, or on level 5 its place and the next. */
export function textOf(scroll: Scroll, places: readonly ReadPlace[], level: number): ScrollText {
  const at = (id: string) => places.find((p) => p.id === id)!;
  return level >= 5 ? scrollText(at(scroll.place), scroll.template, at(scroll.then)) : scrollText(at(scroll.place), scroll.template);
}

/**
 * The panel of a scroll on levels 1-2 of `read`: its text and the pictures of places - the one it names among others of
 * the world (then of any kind) - in the show of "read it to the guest", with no voice of Pip. `pictures`: the picture of
 * each kind of place (src/game/signpost-world.ts READ_PICTURE; handed in - that module needs a page to load).
 */
export function scrollTask(level: number, scroll: Scroll, places: readonly ReadPlace[], rng: Rng, pictures: Readonly<Record<ReadKind, string>>): TellSpec {
  const text = textOf(scroll, places, level), place = places.find((p) => p.id === scroll.place)!;
  const right = pictures[place.kind];
  const pool = [...new Set([...places.map((p) => pictures[p.kind]), ...Object.values(pictures)])].filter((x) => x !== right);
  const others = [...pool.slice(0, places.length - 1), ...shuffle(pool.slice(places.length - 1), rng)];
  const options = shuffle([right, ...others.slice(0, picturesAt(level) - 1)], rng);
  return {
    type: 'tell', level, prompt: 'q_scroll',
    hint: { rungs: [
      { key: null, steps: [{ do: 'readAlong' }] },
      { key: 'h2_note', steps: [{ do: 'slowly' }] },
      { key: 'h3_show', steps: [{ do: 'pulseAnswer' }] },
    ] },
    body: { id: `scroll_${place.id}`, uk: text.uk, ru: text.ru, key: text.key, options, answer: options.indexOf(right), also: null, look: 'scroll' },
  };
}

/**
 * A scope of one scroll's signpost (src/game/scope.ts `WorldScope`): the post and its card are undone when the world is
 * left or the stars of the world are taken out, whichever comes first.
 */
export function scrollScope(): WorldScope {
  let disposed = false;
  const owned: Owned[] = [];
  const run = (o: Owned) => { try { if (typeof o === 'function') o(); else o.dispose(); } catch (e) { console.error(e); } };
  const keep = (stop: Stop): Stop => { owned.push(stop); return stop; };
  return {
    get disposed() { return disposed; },
    shared: (make) => make(),
    on(target, type, fn, options) {
      if (disposed) return () => {};
      const h = fn as EventListener;
      target.addEventListener(type, h, options);
      return keep(() => target.removeEventListener(type, h, options));
    },
    timeout(fn, ms) { if (disposed) return () => {}; const t = setTimeout(fn, ms); return keep(() => clearTimeout(t)); },
    interval(fn, ms) { if (disposed) return () => {}; const t = setInterval(fn, ms); return keep(() => clearInterval(t)); },
    wait: (ms) => new Promise<void>((res) => { if (!disposed) { const t = setTimeout(res, ms); owned.push(() => clearTimeout(t)); } }),
    own(what) { if (disposed) run(what); else owned.push(what); return what; },
    dispose() { if (disposed) return; disposed = true; for (const o of owned.splice(0).reverse()) run(o); },
  };
}
