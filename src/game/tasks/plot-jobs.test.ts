/**
 * The tasks of her own plot (./plot-jobs.ts): the numbers are her plot's, within 10 on level 1 and 20 above, the answer
 * 1 or more, every slot of the text filled on both languages; a plot that does not hold a task gives none, a new glade
 * none at all; the change of the right answer is what the question asked. The plots are made up here.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, type Save } from '../../core/save';
import { mulberry32 } from '../../core/util';
import { emptyGrid, put, writeBuild } from '../build/grid';
import { PLANT_OF } from '../../worlds/glade/visitor-rules';
import { JOB_MAX } from './jobs';
import { GUEST_PLANT, PLOT_JOBS, plotJobOf, plotNow, type PlotNow } from './plot-jobs';

const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1);
const plot = (o: Partial<PlotNow>): PlotNow => ({ beds: 0, planted: 0, seeds: {}, crops: {}, guests: [], pets: [], ...o });
/** Plots made up to hold each task somewhere. */
const PLOTS: PlotNow[] = [
  plot({ beds: 2, planted: 1 }),
  plot({ beds: 6, planted: 4, guests: ['rabbit'] }),
  plot({ beds: 9, planted: 2, seeds: { carrot: 3 }, guests: ['rabbit', 'mouse'], pets: ['owlet'], crops: { carrot: 4, pumpkin: 2 } }),
  plot({ beds: 16, planted: 5, seeds: { pumpkin: 4, raspberry: 1 }, guests: ['rabbit', 'mouse', 'tit', 'snail'], pets: ['owlet', 'kitten', 'pony'], crops: { carrot: 9, pumpkin: 8, sunflower: 3 } }),
  plot({ beds: 20, planted: 19, seeds: { sunflower: 1 } }),
];
const ids = (level: number, p: PlotNow) => new Set(SEEDS.map((s) => plotJobOf(level, p, mulberry32(s))?.spec.body.id).filter(Boolean));

describe('a task of her plot', () => {
  it('numbers of the level, the answer among the four and 1 or more, the texts with no slot left', () => {
    for (const p of PLOTS) for (let level = 1; level <= 5; level++) for (const s of SEEDS.slice(0, 20)) {
      const t = plotJobOf(level, p, mulberry32(s));
      if (!t) continue;
      const { body } = t.spec, cap = level === 1 ? 10 : JOB_MAX;
      const right = body.options[body.answer];
      expect(right, `${body.id} ${level}`).toBeGreaterThanOrEqual(1);
      expect(right).toBeLessThanOrEqual(cap);
      expect(body.options.length).toBe(4);
      for (const part of body.parts) expect(part.n).toBeLessThanOrEqual(cap);
      for (const text of [body.uk, body.ru]) expect(text, body.id).not.toMatch(/[{}@]/);
    }
  });
  it('every task is held by some plot of the list', () => {
    const seen = new Set<string>();
    for (const p of PLOTS) for (let level = 1; level <= 5; level++) for (const id of ids(level, p)) seen.add(id as string);
    expect([...seen].sort()).toEqual(PLOT_JOBS.map((j) => j.id).sort());
  });
  it('a new glade - one bed, its first seed planted, no guest - holds none: the orders then', () => {
    for (let level = 1; level <= 5; level++) expect(plotJobOf(level, plot({ beds: 1, planted: 1 }), mulberry32(1))).toBeNull();
    expect(plotJobOf(1, plot({}), mulberry32(1))).toBeNull();
  });
  it('the customer\'s example: six beds, four growing - plant two; the cat plants them, the guest\'s plant', () => {
    const p = plot({ beds: 6, planted: 4, guests: ['rabbit'] });
    for (const s of SEEDS) {
      const t = plotJobOf(1, p, mulberry32(s))!;
      expect(t.spec.body.id).toBe('job_plot_empty');
      expect(t.spec.body.options[t.spec.body.answer]).toBe(2);
      expect(t.change).toEqual({ kind: 'plant', n: 2, plant: 'carrot' });
      expect(t.spec.body.uk).toBe('Кролик хоче, щоб на всіх грядках щось росло. На ділянці 6 грядок, на 4 уже росте. На скількох грядках ще посадити?');
      expect(t.spec.body.ru).toBe('Кролик хочет, чтобы на всех грядках что-то росло. На участке 6 грядок, на 4 уже растёт. На скольких грядках ещё посадить?');
    }
  });
  it('the change gives what was asked: the seeds that lack, the treat to the ones counted', () => {
    const need = plot({ beds: 7, planted: 0, seeds: { pumpkin: 3 } });
    const t = plotJobOf(2, need, mulberry32(3))!;
    expect(t.spec.body.id).toMatch(/^job_plot_(need|seeds)$/);
    if (t.spec.body.id === 'job_plot_need') expect(t.change).toEqual({ kind: 'seeds', n: 4, plant: 'pumpkin' });
    const store = plot({ crops: { carrot: 3, strawberry: 2, pumpkin: 5 }, guests: ['rabbit', 'snail'] });
    const s = plotJobOf(1, store, mulberry32(5))!;
    expect(s.spec.body.id).toBe('job_plot_store');
    expect(s.spec.body.options[s.spec.body.answer]).toBe(5);
    expect(s.change).toEqual({ kind: 'treat', n: 0, who: ['rabbit', 'snail'] });
  });
  it('level 1 never above 10: a plot of 16 beds gives no task of beds there', () => {
    const big = plot({ beds: 16, planted: 5 });
    expect(plotJobOf(1, big, mulberry32(1))).toBeNull();
    expect(plotJobOf(2, big, mulberry32(1))?.spec.body.id).toBe('job_plot_empty');
  });
  it('a level with none of its own takes the nearest below; the last one is not given again while another is held', () => {
    expect(plotJobOf(5, plot({ beds: 6, planted: 4 }), mulberry32(1))?.spec.body.id).toBe('job_plot_empty');
    const p = PLOTS[2];
    for (const s of SEEDS.slice(0, 20)) expect(plotJobOf(1, p, mulberry32(s), 'job_plot_empty')?.spec.body.id).not.toBe('job_plot_empty');
  });
  it('the same plot and draws give the same task', () => {
    expect(plotJobOf(4, PLOTS[3], mulberry32(9))).toEqual(plotJobOf(4, PLOTS[3], mulberry32(9)));
  });
  it('the guests\' plants are the place\'s', () => {
    expect(GUEST_PLANT).toEqual(PLANT_OF);
  });
});

describe('her plot read from the save', () => {
  it('beds and those planted, seeds, the store, the guests; damaged fields read as none, nothing written', () => {
    const s: Save = defaultSave();
    const g = emptyGrid(8, 8, 3);
    for (let i = 0; i < 5; i++) put(g, i, 0, 'bed');
    put(g, 0, 5, 'wall');
    s.worlds.glade = { ...defaultWorld(), build: writeBuild(g), beds: { '0,0': { plant: 'carrot', steps: 0, day: '2026-12-07' }, '1,0': { plant: 'pumpkin', steps: 2, day: '2026-12-07' } },
      crops: { carrot: 3, pumpkin: 0, sunflower: 'x', snow: 4 }, guests: ['rabbit', 'rabbit', 'dragon'] } as unknown as Save['worlds'][string];
    s.seeds = { strawberry: 2 };
    const before = JSON.stringify(s);
    expect(plotNow(s, ['owlet', 'owlet'])).toEqual({ beds: 5, planted: 2, seeds: { strawberry: 2 }, crops: { carrot: 3 }, guests: ['rabbit'], pets: ['owlet'] });
    expect(JSON.stringify(s)).toBe(before);
    expect(plotNow(defaultSave(), [])).toEqual({ beds: 0, planted: 0, seeds: {}, crops: {}, guests: [], pets: [] });
  });
});
