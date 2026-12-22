/**
 * The pictures of the funny word problems and of the orders (src/s3/riddle-art.ts, src/game/tasks/job-art.ts): every
 * story but a catch and every order has its name; a catch none; every picture of public/art/ is named by them or is the
 * book's (book-*, sky-post-*) - no picture lies there that nothing shows.
 */
import { readdirSync } from 'node:fs';
import { SCHOOL_CARDS } from '../game/school';
import { CUSTOMS, STICKERS, customArt, stickerArt } from '../game/year-map';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TALES } from './riddle-tales';
import { artOfRiddle } from './riddle-art';
import { JOB_ART } from '../game/tasks/job-art';
import { JOBS } from '../game/tasks/jobs';
import { PLOT_JOBS } from '../game/tasks/plot-jobs';
import { askJobs } from '../game/tasks/ask-jobs';
import { ASK_PIECE, type AskKind } from '../game/glade-plot';

const ART = fileURLToPath(new URL('../../public/art', import.meta.url));
/** The names the book gives its own pictures (its stream, 2026-12-10). */
const BOOK = /^(book|sky-post|face)-/;   // the faces of the residents in the task window: tools/face-portraits.mjs

describe('the pictures of the funny word problems', () => {
  it('every story but a catch has a picture name; a catch has none (its picture would give the answer away)', () => {
    for (const t of TALES) {
      if (t.kind === 'trick') expect(artOfRiddle(t.id), t.id).toBeNull();
      else expect(artOfRiddle(t.id), t.id).toMatch(/^[a-z0-9_]+$/);
    }
    expect(artOfRiddle('no_such')).toBeNull();
  });

  it('two stories of one text share one picture', () => {
    const one = TALES.filter((t) => t.id.startsWith('iskorka_caves_'));
    expect(one.length).toBe(2);
    expect(new Set(one.map((t) => t.uk)).size).toBe(1);
    expect(new Set(one.map((t) => artOfRiddle(t.id)))).toEqual(new Set(['iskorka_caves']));
  });

  it('every order, every task of her plot and every count of what Вушко asks for has a picture name, and nothing else is named', () => {
    const ids = [...JOBS.map((j) => j.id), ...PLOT_JOBS.map((j) => j.id), ...(Object.keys(ASK_PIECE) as AskKind[]).flatMap((k) => askJobs(k).map((j) => j.id))].sort();
    expect(Object.keys(JOB_ART).sort()).toEqual(ids);
    for (const name of Object.values(JOB_ART)) expect(name).toMatch(/^(job|plot)-[a-z-]+$/);
  });

  it('the picture names are 48 (the lead\'s order of 2026-12-10: 29 stories, 7 orders, 4 of her plot; the 4 catches without; 8 stories of 2026-12-20, named, no file yet: their cards go without)', () => {
    const names = new Set([...TALES.map((t) => artOfRiddle(t.id)).filter((x) => x !== null), ...Object.values(JOB_ART)]);
    expect(names.size).toBe(48);
  });

  it('every picture of public/art/ is shown by something: a story, an order, a card of a school, or the book', () => {
    // (and the cards of the schools' nature, src/game/school.ts; the stickers and the customs of the map of the year, src/game/year-map.ts)
    const named = new Set([...TALES.map((t) => artOfRiddle(t.id)), ...Object.values(JOB_ART), ...Object.values(SCHOOL_CARDS).flat().map((c) => c.picture),
      ...Object.keys(STICKERS).map(stickerArt), ...CUSTOMS.map((c) => customArt(c.id))]);
    const files = readdirSync(ART).filter((f) => !f.startsWith('.'));
    for (const f of files) {
      expect(f, 'a picture of the bank is a .webp').toMatch(/\.webp$/);
      const name = f.slice(0, -'.webp'.length);
      expect(named.has(name) || BOOK.test(name), `art/${f} is named by no story, order or page of the book`).toBe(true);
    }
  });
});
