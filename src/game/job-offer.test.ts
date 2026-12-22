// @vitest-environment happy-dom
/**
 * The orders of the building on «Моя галявина» (LEARN-45, ./job-offer.ts): only on the glade open in this game, on a calm
 * screen; one a visit; «Так!» plays an order on the panel, solved it is recorded to «Задачі», counted for the day in the
 * place's state and owes a card of the first world's pieces; ✕ or an order closed - the next visit; three a day at most;
 * a card taken away comes again; nothing under the walkthrough's hold.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../core/voice', async (orig) => ({ ...(await orig<typeof import('../core/voice')>()), speaking: () => false }));
import { defaultSave, defaultWorld, type Save } from '../core/save';
import { mulberry32 } from '../core/util';
import { holdCards, withdrawCard } from '../ui/choice-card';
import type { Game } from './context';
import { giftsState, installGifts } from './gift-card';
import { JOBS_A_DAY, JOB_CARD, JOB_GIFTS_OF, JOB_WAIT_S, installJobs, jobSolved, jobsSolved, jobsState } from './job-offer';
import { isJob } from './tasks/jobs';
import { emptyGrid, put, writeBuild } from './build/grid';
import { setPlot, type AskKind, type GladePlace } from './glade-plot';
import type { TaskResult } from './taskviews/panel';

const DAY = '2026-12-07';

describe('the orders of the day in the place\'s state', () => {
  it('none, damaged or another day - 0; counted up; a day later than today (the clock back) - all of them', () => {
    expect(jobsSolved({}, DAY)).toBe(0);
    for (const bad of [null, 'x', { day: 7 }, { day: DAY, n: -1 }, { day: DAY, n: 1.5 }]) expect(jobsSolved({ jobs: bad }, DAY), JSON.stringify(bad)).toBe(0);
    const ws: Record<string, unknown> = {};
    jobSolved(ws, DAY); jobSolved(ws, DAY);
    expect(ws.jobs).toEqual({ day: DAY, n: 2 });
    expect(jobsSolved(ws, '2026-12-08')).toBe(0);
    jobSolved(ws, '2026-12-08');
    expect(ws.jobs).toEqual({ day: '2026-12-08', n: 1 });
    expect(jobsSolved(ws, DAY)).toBe(JOBS_A_DAY);
  });
});

describe('the cat\'s card of an order (installJobs)', () => {
  beforeEach(() => {
    document.body.innerHTML = ''; jobsState.held = false; jobsState.day = DAY; jobsState.wait = null;
    giftsState.held = true; holdCards('other', false);
  });
  afterEach(() => { jobsState.day = null; giftsState.held = false; document.body.innerHTML = ''; });

  function game(world = 'glade', result: TaskResult = { solved: true, wrong: 1 }) {
    const save: Save = defaultSave(), lines: string[] = [], specs: { type: string; body: { id: string } }[] = [];
    save.skills.add.level = save.skills.sub.level = 5;          // her sums to 20: the tasks of her plot keep to them
    save.worlds.fairy = { ...defaultWorld(), final: true };
    const ws = (save.worlds.glade = defaultWorld()) as unknown as Record<string, unknown>;
    const g = {
      worldId: world, save, ws, rng: mulberry32(3), busy: false, paused: false, started: () => true, persist: vi.fn(),
      speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } },
      task: vi.fn(async () => result),
      hooksFor: () => ({ prompt: () => {}, number: () => {}, good: () => {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() }),
      plan: { done: vi.fn((spec: { type: string; body: { id: string } }) => { specs.push(spec); }) }, praise: vi.fn(async () => {}),
    };
    const gifts = installGifts(g as unknown as Game);
    const jobs = installJobs(g as unknown as Game);
    const tick = (s = 1, canMove = true) => { for (let i = 0; i < s; i++) jobs.update(1, canMove); };
    const card = () => document.getElementById(JOB_CARD.id);
    const settle = async () => { for (let i = 0; i < 4; i++) await new Promise<void>((r) => { setTimeout(r, 0); }); };
    return { g, save, ws, lines, specs, gifts, jobs, tick, card, settle };
  }

  it('on the glade, after a calm while: the card and the cat\'s offer; elsewhere none; the glade shut - none', () => {
    const h = game();
    h.tick(JOB_WAIT_S - 1);
    expect(h.card()).toBeNull();
    h.tick();
    expect(h.card()).not.toBeNull();
    expect(h.lines).toEqual(['glade_order_offer']);
    for (const w of ['fairy', 'hub']) { document.body.innerHTML = ''; const o = game(w); o.tick(30); expect(o.card(), w).toBeNull(); }
  });

  it('«Так!»: an order on the panel; solved - «Задачі» recorded, counted for the day, a card of the first world\'s pieces owed, the praise', async () => {
    const h = game();
    h.tick(JOB_WAIT_S);
    document.getElementById('jobYes')!.click(); await h.settle();
    expect(h.g.task).toHaveBeenCalledTimes(1);
    expect(h.specs.length).toBe(1);
    expect([h.specs[0].type, isJob(h.specs[0].body.id)]).toEqual(['riddle', true]);
    expect(h.save.skills.problems?.tasks).toBe(1);
    expect(h.ws.jobs).toEqual({ day: DAY, n: 1 });
    expect(h.save.giftsDue).toBe(1);
    expect(h.gifts.state().from).toBe(JOB_GIFTS_OF);
    expect(h.g.praise).toHaveBeenCalledTimes(1);
    expect(h.jobs.state()).toMatchObject({ solved: 1, solvedToday: 1, offered: true, last: h.specs[0].body.id });
    h.tick(30);
    expect(h.card()).toBeNull();                                         // one a visit
  });

  it('the order closed: nothing recorded, nothing counted, nothing owed; the next at the next visit', async () => {
    const h = game('glade', { solved: false, wrong: 2 });
    h.tick(JOB_WAIT_S);
    const skills = JSON.stringify(h.save.skills);
    document.getElementById('jobYes')!.click(); await h.settle();
    expect(JSON.stringify(h.save.skills)).toBe(skills);
    expect(h.ws).not.toHaveProperty('jobs');
    expect(h.save).not.toHaveProperty('giftsDue');
    h.tick(30);
    expect(h.card()).toBeNull();
    h.g.worldId = 'hub'; h.tick(); h.g.worldId = 'glade';               // she went out and came back: a new visit
    h.tick(JOB_WAIT_S);
    expect(h.card()).not.toBeNull();
  });

  it('✕: no order this visit, the next one at the next visit', async () => {
    const h = game();
    h.tick(JOB_WAIT_S);
    document.getElementById(JOB_CARD.closeId)!.click(); await h.settle();
    expect(h.jobs.state().declined).toBe(1);
    h.tick(30);
    expect(h.card()).toBeNull();
    h.g.worldId = 'fairy'; h.tick(); h.g.worldId = 'glade';
    h.tick(JOB_WAIT_S);
    expect(h.card()).not.toBeNull();
  });

  it('three solved a day at most; the next day again; a day later than today (the clock back) - none', () => {
    const h = game();
    h.ws.jobs = { day: DAY, n: JOBS_A_DAY };
    h.tick(30);
    expect(h.card()).toBeNull();
    jobsState.day = '2026-12-08';
    h.tick(JOB_WAIT_S);
    expect(h.card()).not.toBeNull();
    document.body.innerHTML = '';
    const back = game();
    back.ws.jobs = { day: '2026-12-09', n: 1 };
    back.tick(30);
    expect(back.card()).toBeNull();
  });

  it('the screen not hers - no card; one up goes when it stops being hers and comes again at the next calm moment', async () => {
    const h = game();
    h.tick(30, false);
    expect(h.card()).toBeNull();
    h.tick(JOB_WAIT_S);
    expect(h.card()).not.toBeNull();
    h.tick(1, false); await h.settle();
    expect(h.jobs.state().withdrawn).toBe(1);
    h.tick(JOB_WAIT_S);
    expect(h.card()).not.toBeNull();
    withdrawCard(JOB_CARD.id); await h.settle();
  });

  it('under the walkthrough\'s hold no card comes', () => {
    jobsState.held = true;
    const h = game();
    h.tick(30);
    expect(h.card()).toBeNull();
    jobsState.held = false;
    h.tick(JOB_WAIT_S);
    expect(h.card()).not.toBeNull();
  });

  describe('a task of her own plot', () => {
    /** Her plot: six beds, four of them planted, the rabbit come; the place's handler counts what it was asked. */
    function onPlot(result?: TaskResult) {
      const h = game('glade', result);
      const g = emptyGrid(8, 8, 3);
      for (let i = 0; i < 6; i++) put(g, i, 0, 'bed');
      h.ws.build = writeBuild(g);
      h.ws.beds = Object.fromEntries([0, 1, 2, 3].map((i) => [`${i},0`, { plant: 'carrot', steps: 0, day: DAY }]));
      h.ws.guests = ['rabbit'];
      const asked: unknown[][] = [];
      const place: GladePlace = { reward: (...a) => { asked.push(a); return { done: a[1] }; }, pets: () => [], rabbit: () => null };
      setPlot(h.g as unknown as Game, place);
      return { ...h, asked };
    }
    it('held - it comes in place of an order; solved - the change asked made, then as an order: recorded, counted, the card owed', async () => {
      const h = onPlot();
      h.tick(JOB_WAIT_S);
      document.getElementById('jobYes')!.click(); await h.settle();
      expect(h.specs[0].body.id).toBe('job_plot_empty');
      expect(h.asked).toEqual([['plant', 2, { plant: 'carrot', who: undefined }]]);
      expect(h.jobs.state().change).toEqual({ kind: 'plant', n: 2, plant: 'carrot', done: 2 });
      expect(h.save.skills.problems?.tasks).toBe(1);
      expect(h.ws.jobs).toEqual({ day: DAY, n: 1 });
      expect(h.save.giftsDue).toBe(1);
      // the cat offers what it is, and says the change in place of the praise
      expect(h.lines).toEqual(['glade_garden_offer', 'glade_garden_planted']);
      expect(h.g.praise).not.toHaveBeenCalled();
    });
    it('closed - nothing changes on the glade', async () => {
      const h = onPlot({ solved: false, wrong: 1 });
      h.tick(JOB_WAIT_S);
      document.getElementById('jobYes')!.click(); await h.settle();
      expect(h.specs[0].body.id).toBe('job_plot_empty');
      expect(h.asked).toEqual([]);
      expect(h.jobs.state().change).toBeNull();
    });
    it('Вушко not settled: `rabbit` null - an order, as ever', async () => {
      const h = game();
      setPlot(h.g as unknown as Game, { reward: () => ({ done: 0 }), pets: () => [], rabbit: () => null });
      h.tick(JOB_WAIT_S);
      expect(h.lines).toEqual(['glade_order_offer']);
      expect(h.card()!.querySelector('.tr-what-asked')).toBeNull();
      withdrawCard(JOB_CARD.id); await h.settle();
    });
    it('no handler of the place (or a plot that holds none) - an order, as before', async () => {
      const h = game();
      h.tick(JOB_WAIT_S);
      document.getElementById('jobYes')!.click(); await h.settle();
      expect(h.specs[0].body.id).not.toMatch(/^job_plot_/);
      expect(h.jobs.state().change).toBeNull();
      expect(h.lines).toEqual(['glade_order_offer']);
    });
  });

  describe('Вушко settled on the glade: his asks in the place of the nameless orders', () => {
    /** The place with Вушко settled: `due` on each day asked; what she took, in order. */
    function settled(due: { kind: AskKind; n: number } | null, o: { result?: TaskResult; carrots?: number } = {}) {
      const h = game('glade', o.result);
      if (o.carrots) h.ws.crops = { carrot: o.carrots };
      const took: string[] = [], days: string[] = [], asked: unknown[][] = [], now = { due };
      setPlot(h.g as unknown as Game, {
        reward: (...a) => { asked.push(a); return { done: a[1] }; }, pets: () => [],
        rabbit: (day) => { days.push(day); const d = now.due; return { due: d && { ...d, begin: () => { took.push(`begin ${d.kind}`); return () => { took.push(`hers ${d.kind}`); now.due = null; }; } } }; },
      });
      return { ...h, took, days, asked, now };
    }
    const KINDS: [AskKind, number][] = [['carrot', 1], ['path', 3], ['beds', 2], ['flowers', 1], ['lamp', 1], ['fence', 4], ['house', 1]];

    it.each(KINDS)('%s: his card with its picture and ×%i, the cat\'s line of it; «Так!» - its count, hers once solved, and all of an order', async (kind, n) => {
      const h = settled({ kind, n }, { carrots: 2 });
      h.tick(JOB_WAIT_S);
      expect(h.lines).toEqual([`glade_ask_${kind}`]);
      expect(h.card()!.querySelector('.tr-who')!.textContent).toBe('🐰');
      const what = h.card()!.querySelector('.tr-what-asked')!;
      expect(what.textContent).toContain(`×${n}`);
      expect(!!what.querySelector('img[src^="build-icons/"]') || /[🥕🏠]/u.test(what.textContent!)).toBe(true);
      expect(h.took).toEqual([]);
      document.getElementById('jobYes')!.click(); await h.settle();
      expect(h.specs[0].body.id).toMatch(new RegExp(`^job_ask_${kind}_\\d$`));
      expect(h.took).toEqual([`begin ${kind}`, `hers ${kind}`]);
      expect(h.save.skills.problems?.tasks).toBe(1);
      expect(h.ws.jobs).toEqual({ day: DAY, n: 1 });
      expect(h.save.giftsDue).toBe(1);
      expect(h.gifts.state().from).toBe(JOB_GIFTS_OF);
      expect(h.g.praise).toHaveBeenCalledTimes(1);
      expect(h.asked).toEqual([]);
      expect(h.days[0]).toBe(DAY);
    });
    it('the count closed or ✕: not hers, nothing recorded; the same ask at the next visit', async () => {
      const h = settled({ kind: 'path', n: 3 }, { result: { solved: false, wrong: 1 } });
      h.tick(JOB_WAIT_S);
      document.getElementById('jobYes')!.click(); await h.settle();
      expect(h.took).toEqual(['begin path']);
      expect(h.ws).not.toHaveProperty('jobs');
      h.tick(30);
      expect(h.card()).toBeNull();
      const again = async () => { h.g.worldId = 'hub'; h.tick(); h.g.worldId = 'glade'; h.tick(JOB_WAIT_S); expect(h.lines.at(-1)).toBe('glade_ask_path'); expect(h.card()).not.toBeNull(); };
      await again();
      document.getElementById(JOB_CARD.closeId)!.click(); await h.settle();
      expect([h.took, h.now.due]).toEqual([['begin path'], { kind: 'path', n: 3 }]);
      await again();
      withdrawCard(JOB_CARD.id); await h.settle();
    });
    it('the carrot with none in her store: the cat gives a seed, and says so in the place of the praise', async () => {
      const h = settled({ kind: 'carrot', n: 1 });
      h.tick(JOB_WAIT_S);
      document.getElementById('jobYes')!.click(); await h.settle();
      expect(h.asked).toEqual([['seeds', 1, { plant: 'carrot', who: undefined }]]);
      expect(h.lines).toEqual(['glade_ask_carrot', 'glade_garden_seeds']);
      expect(h.g.praise).not.toHaveBeenCalled();
    });
    it('none due: a task of her plot if it holds one, else nothing at all - never the nameless order; one that comes due is offered', async () => {
      const h = settled(null);
      h.tick(JOB_WAIT_S * 5);
      expect([h.card(), h.lines, h.jobs.state().offered]).toEqual([null, [], false]);
      const g = emptyGrid(8, 8, 3);
      for (let i = 0; i < 6; i++) put(g, i, 0, 'bed');
      h.ws.build = writeBuild(g);
      h.ws.beds = { '0,0': { plant: 'carrot', steps: 0, day: DAY } };
      h.tick(JOB_WAIT_S);
      expect(h.lines).toEqual(['glade_garden_offer']);
      expect(h.card()!.querySelector('.tr-who')!.textContent).toBe('🐱');
      withdrawCard(JOB_CARD.id); await h.settle();
      h.now.due = { kind: 'lamp', n: 1 };                                  // an ask goes before a task of the plot
      h.tick(JOB_WAIT_S);
      expect(h.lines.at(-1)).toBe('glade_ask_lamp');
      withdrawCard(JOB_CARD.id); await h.settle();
    });
    it('the day\'s three solved: no ask either till tomorrow', () => {
      const h = settled({ kind: 'lamp', n: 1 });
      h.ws.jobs = { day: DAY, n: JOBS_A_DAY };
      h.tick(30);
      expect(h.card()).toBeNull();
      jobsState.day = '2026-12-08';
      h.tick(JOB_WAIT_S);
      expect(h.lines).toEqual(['glade_ask_lamp']);
    });
  });
});
