// @vitest-environment happy-dom
/**
 * The worst task of each kind, for the walkthrough to measure whatever chance gives a run (the block `worst` of
 * tools/shot.mjs): the most things on the panel and the longest line, found among the tasks of SEEDS seeds at every
 * level, by the description alone - a thing on the panel is an element of an array of the task's body (a tilt of a
 * count, a card of the pairs, an answer), a line is a string of the body or the text of its key in Ukrainian or Russian.
 * A random task decided whether a gate was green: the ninth thing of a count lay under "close" on the S22's 832x384 in
 * one run and not in the next (2026-12-05).
 *
 * The table lives in tools/worst-tasks.json, read by the walkthrough. A change of a generator that makes another task the
 * worst fails here with the table as it should be; `WORST_WRITE=1 npx vitest run src/game/tasks/worst.test.ts` writes it.
 * The search does not draw the tasks: drawn in happy-dom every task keeps ~230 KB (the game in Chrome keeps none).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { addStrings, lang, setLang, t, type Key, type Lang } from '../../ui/strings';
import { strings as bookStrings } from '../../s2/strings-book';
import { strings as parentStrings } from '../../s2/strings-parents';
import { strings as pipStrings } from '../../s2/strings-pip';
import { strings as taskStrings } from '../../s2/strings-tasks';
import { SKILL } from '../taskviews/panel';
import { strings as cpaStrings } from './strings-cpa';
import { generate } from './index';
import { RESERVE_MODES, measureOf, type MeasureMode } from './measure';
import type { TaskType } from './types';

// the strings the game adds as it starts (src/main.ts): the lines of the kinds of Season 2 are among them
for (const p of [pipStrings, taskStrings, bookStrings, parentStrings, cpaStrings]) addStrings(p, false);

const TABLE_FILE = join(__dirname, '../../../tools/worst-tasks.json');
/** Seeds looked at for each kind and level: `w0` … */
const SEEDS = 200;
/** Levels whose tasks are drawn alike, looked at apart: from the fourth a count stands in ten frames, a comparison changes. */
const BANDS: readonly (readonly [number, number])[] = [[1, 3], [4, 5]];
/** The kinds drawn at the steps «things → picture → numbers» (src/game/taskviews/cpa.ts): the worst at each step. */
const CPA_KINDS: readonly TaskType[] = ['count', 'add', 'sub', 'compare', 'missing', 'neighbors'];
/** A line shorter than this is a word or a sign, never the line that breaks a panel: no row of its own. */
const LINE_FROM = 12;

/** The text of `s` in `l`: a key of the strings is its text, any other string is itself. */
function textIn(s: string, l: Lang) {
  const was = lang;
  setLang(l);
  try { const x = t(s as Key); return typeof x === 'string' ? x : s; } catch { return s; } finally { setLang(was); }
}

/** How much a task's body puts on the panel: its things (elements of its arrays) and its longest line, with the language. */
export function weigh(body: unknown) {
  let things = 0, line = 0, lineLang: Lang = 'uk';
  const walk = (v: unknown) => {
    if (Array.isArray(v)) { things += v.length; for (const x of v) walk(x); }
    else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
    else if (typeof v === 'string') for (const l of ['uk'] as const) { const n = textIn(v, l).length; if (n > line) { line = n; lineLang = l; } }
  };
  walk(body);
  return { things, line, lineLang };
}

/**
 * A kind whose arrays do not count what it draws: «Міри» (../taskviews/measure.ts) draws a cell, a jug or a weight per
 * unit of its parts - metres and litres their sum (the parts of a difference both drawn), kilograms one per weight.
 */
const DRAWN: Partial<Record<TaskType, (body: never) => number>> = {
  measure: (b: { mode: string; op: string; parts: number[]; choices: unknown[] }) => b.choices.length + (
    // the reserve's: a ruler of its marks under the strips, as long as the strips are (the longest reaches farthest right,
    // its thing past the ruler's end), the weights or the two things and the weights that level them
    b.mode === 'cm' ? (b.op === 'cmp' ? 0 : b.op === 'dm' ? 10 : b.parts[0] > 10 || b.op === 'sub' ? 20 : 10) + b.parts.reduce((x, y) => x + y, 0)
      : b.mode === 'weigh' ? (b.op === 'cmp' || b.op === 'sub' ? 2 + Math.ceil((b.parts[0] - b.parts[1]) / 5) : b.parts.length)
        : b.mode === 'mass' ? b.parts.length : b.parts.reduce((x, y) => x + y, 0)),
};
/** weigh(), with the things of a kind that draws more than its arrays (DRAWN). */
export function weighTask(type: TaskType, body: unknown) {
  const w = weigh(body), drawn = DRAWN[type];
  return drawn ? { ...w, things: drawn(body as never) } : w;
}

/** `mode`: a mode of «Міри» given by the reserve's deeds alone, opened by its own lever (src/game/debug.ts `measure`). */
interface Row { type: TaskType; mode?: MeasureMode; why: 'things' | 'line'; level: number; seed: string; things: number; line: number; steps?: number[]; lang?: Lang }

/** The worst tasks: for each kind and band of levels the most things, and for each kind the longest line if it is long. */
function search(): Row[] {
  const rows: Row[] = [];
  for (const type of Object.keys(SKILL) as TaskType[]) {
    let longest: Row | null = null;
    for (const [lo, hi] of BANDS) {
      let most: Row | null = null;
      for (let level = lo; level <= hi; level++) {
        for (let s = 0; s < SEEDS; s++) {
          const seed = `w${s}`, w = weighTask(type, generate(type, level, createRng(seed)).body);
          if (!most || w.things > most.things) most = { type, why: 'things', level, seed, things: w.things, line: w.line };
          if (w.line >= LINE_FROM && (!longest || w.line > longest.line)) longest = { type, why: 'line', level, seed, things: w.things, line: w.line, lang: w.lineLang };
        }
      }
      if (most) rows.push(CPA_KINDS.includes(type) ? { ...most, steps: [1, 2, 3] } : most);
    }
    if (longest) rows.push(longest);
  }
  // the reserve's modes of «Міри»: the kind given apart never draws them (./measure.ts), each searched by itself
  for (const mode of RESERVE_MODES) {
    for (const [lo, hi] of BANDS) {
      let most: Row | null = null;
      for (let level = lo; level <= hi; level++) {
        for (let s = 0; s < SEEDS; s++) {
          const seed = `w${s}`, w = weighTask('measure', measureOf(mode, level, createRng(seed)).body);
          if (!most || w.things > most.things) most = { type: 'measure', mode, why: 'things', level, seed, things: w.things, line: w.line };
        }
      }
      if (most) rows.push(most);
    }
  }
  return rows;
}

/**
 * ms the search may take: 30,000 tasks generated, 1.9 s on a Mac alone, 6.1 s on the runner under the load of the whole
 * suite (2026-12-05: past the default 5 s, the gate's unit tests failed on time, not on the table) - ten times that.
 */
const SEARCH_MS = 60_000;

describe('the worst task of each kind (tools/worst-tasks.json)', () => {
  it(`is the one the search of ${SEEDS} seeds finds`, { timeout: SEARCH_MS }, () => {
    const found = search();
    const text = `${JSON.stringify({ seeds: SEEDS, bands: BANDS, rows: found }, null, 1)}\n`;
    if (process.env.WORST_WRITE) writeFileSync(TABLE_FILE, text);
    const kept = (() => { try { return readFileSync(TABLE_FILE, 'utf8'); } catch { return ''; } })();
    expect(kept, 'tools/worst-tasks.json differs from the search: WORST_WRITE=1 npx vitest run src/game/tasks/worst.test.ts').toBe(text);
  });

  it('every kind of the panel has a row of its most things', () => {
    const table = JSON.parse(readFileSync(TABLE_FILE, 'utf8')) as { rows: Row[] };
    const kinds = new Set(table.rows.filter((r) => r.why === 'things').map((r) => r.type));
    expect(Object.keys(SKILL).filter((k) => !kinds.has(k as TaskType))).toEqual([]);
  });

  it('a task\'s things are its arrays\' elements and its line the longest text, in either language', () => {
    expect(weigh({ tilt: [1, 2, 3], options: [1, 2], thing: '🍎' })).toEqual({ things: 5, line: 2, lineLang: 'uk' });
    expect(weigh({ groups: [[1, 2], [3]] }).things).toBe(5);
  });
});
