// @vitest-environment happy-dom
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState, type Save } from '../core/save';
import { mulberry32 } from '../core/util';
import { trailHint, trailLine, trailOf } from './star-trail';
import { EN } from '../s2/strings-en';
import { strings as taskStrings } from '../s2/strings-tasks';
import CORE_CLIPS from '../core/clips.json';
import { READ_PLACES } from '../worlds/fairy/read-places';
import { MYSTERY_COLOR, MYSTERY_COUNT, MYSTERY_GOLD_SET, MYSTERY_MIN_SPOTS, MYSTERY_REWARD, MYSTERY_STEPS, dailyStars, goldStars, goldStep, mysteryOf, mysteryProblems } from './mystery';
import { createMystery, mysteryHold, type MysteryHost } from './mystery-stars';
import type { Stage } from './stage';
import { statOf } from './skills';
import type { TaskResult } from './taskviews/panel';
import { loadWorlds } from '../worlds';

/** Every world of the registry with its code (a next world's is loaded on demand, src/worlds/index.ts). */
const WORLDS = await loadWorlds();

vi.mock('../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
vi.mock('./fx', () => ({ glowTex: null, Sparks: class {} }));

const SPOTS = Array.from({ length: 24 }, (_, i) => ({ x: (i % 6) * 10, z: Math.floor(i / 6) * 10 }));
const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);

describe('the stars of a day (src/game/mystery.ts)', () => {
  it('ten different places of the world, the same all day; ids 0..9', () => {
    const a = dailyStars('fairy', '2026-11-20', 24), b = dailyStars('fairy', '2026-11-20', 24);
    expect(a).toEqual(b);
    expect(a).toHaveLength(MYSTERY_COUNT);
    expect(new Set(a.map((s) => s.spot)).size).toBe(MYSTERY_COUNT);
    expect(a.map((s) => s.id)).toEqual([...Array(MYSTERY_COUNT).keys()]);
    for (const s of a) expect(s.spot).toBeLessThan(24);
  });

  it('another day, other places: never all ten the same, on average not even half', () => {
    const ds = days(30);
    const shared = ds.slice(1).map((d, i) => {
      const before = new Set(dailyStars('fairy', ds[i], 24).map((s) => s.spot));
      return dailyStars('fairy', d, 24).filter((s) => before.has(s.spot)).length;
    });
    expect(Math.max(...shared)).toBeLessThan(MYSTERY_COUNT);
    expect(shared.reduce((x, y) => x + y, 0) / shared.length).toBeLessThan(MYSTERY_COUNT / 2);
    // and another world on the same day stands its stars otherwise
    expect(dailyStars('forest', '2026-11-20', 24)).not.toEqual(dailyStars('fairy', '2026-11-20', 24));
  });

  it('the kinds as even as can be (4 + 3 + 3); each star plays a step of its kind, green both of its steps over the days', () => {
    const greens = new Set<string>();
    for (const d of days(20)) {
      const stars = dailyStars('fairy', d, 24);
      const count = (k: string) => stars.filter((s) => s.kind === k).length;
      expect([count('blue'), count('red'), count('green')].sort()).toEqual([3, 3, 4]);
      for (const s of stars) expect(MYSTERY_STEPS[s.kind]).toContain(s.step);
      for (const s of stars.filter((x) => x.kind === 'green')) greens.add(s.step);
    }
    expect([...greens].sort()).toEqual(['compare', 'pattern']);
  });

  /** A day as one line: each star's place, the first letter of its kind and of its step. */
  const line = (world: string, day: string, spots: number, gold?: boolean) => dailyStars(world, day, spots, gold).map((s) => `${s.spot}${s.kind[0]}${s.step[0]}`).join(' ');
  /** Twelve days of three worlds and a world of seven places, as the rule drew them before part I (taken on that code). */
  const BEFORE: Record<string, string> = {
    'fairy 2026-11-20 24': '9rs 13gp 17ba 5rs 16gc 20ba 23rs 7gp 8ba 6rs',
    'fairy 2026-12-01 24': '2gc 19ba 10rs 4gp 17ba 6rs 1gp 3ba 0rs 8gp',
    'fairy 2026-12-02 24': '21gp 16ba 22rs 18gc 8ba 20rs 3gp 2ba 9rs 23gp',
    'fairy 2026-12-31 24': '5rs 0gc 13ba 2rs 17gc 8ba 7rs 4gc 15ba 1rs',
    'forest 2026-11-20 22': '11gc 17ba 19rs 18gc 4ba 0rs 14gp 9ba 21rs 13gp',
    'forest 2026-12-01 22': '17rs 19gp 12ba 8rs 16gp 13ba 18rs 3gc 7ba 14rs',
    'forest 2026-12-02 22': '9rs 5gc 21ba 0rs 14gp 20ba 11rs 3gp 10ba 1rs',
    'forest 2026-12-31 22': '15gc 20ba 21rs 2gp 1ba 0rs 5gc 12ba 3rs 6gp',
    'sea 2026-11-20 20': '6ba 11rs 1gc 18ba 9rs 4gp 16ba 14rs 8gc 15ba',
    'sea 2026-12-01 20': '2ba 0rs 9gp 18ba 4rs 6gp 10ba 14rs 19gp 11ba',
    'sea 2026-12-02 20': '7gc 1ba 5rs 0gc 15ba 18rs 16gc 17ba 3rs 13gp',
    'sea 2026-12-31 20': '1rs 8gp 4ba 9rs 12gp 5ba 0rs 16gp 17ba 19rs',
    'fairy 2026-12-01 7': '1rs 2gc 0ba 5rs 4gc 6ba 3rs',
  };

  it('without golden stars a day is the day of before part I: the same places, kinds and steps', () => {
    for (const [key, stars] of Object.entries(BEFORE)) {
      const [world, day, spots] = key.split(' ');
      expect(line(world, day, +spots), key).toBe(stars);
      expect(line(world, day, +spots, false), key).toBe(stars);
    }
  });

  it('golden stars: once Pip is met and while English is on', () => {
    const save = (met: boolean, english: boolean) => ({ pip: { met, pieces: [], cap: 'purple' as const }, english });
    expect([goldStars(save(false, true)), goldStars(save(false, false)), goldStars(save(true, false)), goldStars(save(true, true))]).toEqual([false, false, false, true]);
    expect(goldStars(defaultSave())).toBe(false);
  });

  it('a day with golden stars: 3 blue, 2 red, 2 green and 3 golden, each a step of its kind; the golden play both of theirs', () => {
    expect(MYSTERY_GOLD_SET).toHaveLength(MYSTERY_COUNT);
    const golden = new Set<string>(), orders = new Set<string>();
    for (const world of ['fairy', 'forest', 'sky']) for (const d of days(20)) {
      const stars = dailyStars(world, d, 24, true);
      const count = (k: string) => stars.filter((s) => s.kind === k).length;
      expect([count('blue'), count('red'), count('green'), count('gold')], `${world} ${d}`).toEqual([3, 2, 2, 3]);
      for (const s of stars) expect(MYSTERY_STEPS[s.kind], `${world} ${d}`).toContain(s.step);
      for (const s of stars.filter((x) => x.kind === 'gold')) golden.add(s.step);
      orders.add(stars.map((s) => s.kind[0]).join(''));
      expect(dailyStars(world, d, 24, true)).toEqual(stars);          // the same all day
    }
    expect([...golden].sort()).toEqual(['en_count', 'en_tap']);
    expect(orders.size).toBeGreaterThan(40);                           // an order of the day, not one order for all
  });

  it('the golden day stands its stars at the very places of the day without: the day she meets Pip no star moves', () => {
    for (const [key] of Object.entries(BEFORE)) {
      const [world, day, spots] = key.split(' ');
      const plain = dailyStars(world, day, +spots), gold = dailyStars(world, day, +spots, true);
      expect(gold.map((s) => [s.id, s.spot]), key).toEqual(plain.map((s) => [s.id, s.spot]));
      expect(gold.some((s) => s.kind === 'gold'), key).toBe(true);
    }
  });

  it('a world of fewer places than ten: as many stars as places, their kinds the first of the day\'s set', () => {
    const stars = dailyStars('fairy', '2026-12-01', 7, true);
    expect(stars).toHaveLength(7);
    const whole = dailyStars('fairy', '2026-12-01', 24, true);
    expect(whole.filter((s) => s.kind === 'gold')).toHaveLength(3);
    for (const k of ['blue', 'red', 'green', 'gold'] as const) expect(stars.filter((s) => s.kind === k).length).toBeLessThanOrEqual(MYSTERY_GOLD_SET.filter((x) => x === k).length);
  });

  it('gold is a colour of its own, the gold of English', () => {
    expect(MYSTERY_COLOR.gold).toBe('#ffd54a');
    expect(new Set(Object.values(MYSTERY_COLOR)).size).toBe(4);
    expect(Object.keys(MYSTERY_STEPS).sort()).toEqual(['blue', 'gold', 'green', 'red']);
  });

  it('the save: the state of the day kept while it lasts, a new day starts it anew; a damaged state too', () => {
    const ws = worldState(defaultSave(), 'fairy');
    const m = mysteryOf(ws, '2026-11-20');
    m.solved.push(3); m.told = true;
    expect(mysteryOf(ws, '2026-11-20')).toBe(m);
    expect(mysteryOf(ws, '2026-11-21')).toEqual({ day: '2026-11-21', solved: [] });
    (ws as unknown as { mystery: unknown }).mystery = { day: '2026-11-21', solved: 'x' };
    expect(mysteryOf(ws, '2026-11-21')).toEqual({ day: '2026-11-21', solved: [] });
  });

  it('a world names at least MYSTERY_MIN_SPOTS places, none closer than 6 m to another; every world that names them does', () => {
    expect(mysteryProblems({ spots: SPOTS })).toEqual([]);
    expect(mysteryProblems({ spots: SPOTS.slice(0, MYSTERY_MIN_SPOTS - 1) })).toHaveLength(1);
    expect(mysteryProblems({ spots: [...SPOTS, { x: 1, z: 1 }] })).toEqual(['places 0 and 24 of the mysterious stars stand closer than 6 m']);
    expect(WORLDS.filter((w) => w.mystery).flatMap((w) => mysteryProblems(w.mystery!))).toEqual([]);
    expect(WORLDS.find((w) => w.id === 'fairy')?.mystery).toBeDefined();
  });
});

/** A game of the tests: `answer` is what the next task ends with. */
function host(save: Save = defaultSave()) {
  const ws = worldState(save, 'fairy');
  const lines: string[] = [];
  let answer: TaskResult = { solved: true, wrong: 1 };
  const asked: string[] = [], levels: number[] = [];
  const g = {
    scene: new THREE.Scene(), save, ws, world: { id: 'fairy', mystery: { spots: SPOTS } },
    ground: { resolve: () => {} }, groundY: () => 0,
    hero: { root: new THREE.Object3D() }, cam: { focus: null }, sparks: { burst: vi.fn() },
    speech: { line: async (k: string) => { lines.push(k); }, english: async (id: string) => { lines.push(`en ${id}`); } },
    task: (open: () => Promise<TaskResult>) => open(), hooksFor: () => ({}),
    plan: { runTask: async (type: string, level: number) => { asked.push(type); levels.push(level); return answer; } }, rng: Math.random,
    addStars: vi.fn(), above: (p: THREE.Vector3, dy: number) => p.clone().setY(p.y + dy), praise: async () => {}, persist: vi.fn(),
  };
  let busy = false;
  const stage = (): Stage => ({ busy: () => busy, take: () => { busy = true; }, release: () => { busy = false; } });
  return { g: g as unknown as MysteryHost & typeof g, stage, lines, asked, levels, setAnswer: (r: TaskResult) => { answer = r; } };
}

describe('the stars in the world (src/game/mystery-stars.ts)', () => {
  afterEach(() => { mysteryHold.held = false; mysteryHold.day = null; mysteryHold.all = false; });
  const geo = new THREE.BoxGeometry();

  it('ten stars of the day at their places, one draw call, each with its spot; the world without places has none', () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), m = createMystery(h.g, geo, h.stage);
    expect(m.today).toHaveLength(MYSTERY_COUNT);
    expect(m.spots).toHaveLength(MYSTERY_COUNT);
    expect(m.unsolved()).toHaveLength(MYSTERY_COUNT);
    expect(h.g.scene.children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh)).toHaveLength(1);
    const today = dailyStars('fairy', '2026-11-20', SPOTS.length);
    m.today.forEach((s, i) => { expect(s.pos.x).toBe(SPOTS[today[i].spot].x); expect(s.pos.z).toBe(SPOTS[today[i].spot].z); });
    m.dispose();
    expect(h.g.scene.children).toHaveLength(0);
    const none = host(); (none.g.world as { mystery?: unknown }).mystery = undefined;
    expect(createMystery(none.g, geo, none.stage).today).toHaveLength(0);
  });

  it('closed: the star stays, nothing given; solved: three stars, kept in the save, off the compass', async () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), m = createMystery(h.g, geo, h.stage);
    const s = m.today[0], spot = m.spots[0], held = m.unsolved();
    h.setAnswer({ solved: false, wrong: 2 });
    spot.run(); await vi.waitFor(() => expect(h.lines).toContain('mystery_wait'));
    expect(h.g.addStars).not.toHaveBeenCalled();
    expect(spot.on()).toBe(true);
    h.setAnswer({ solved: true, wrong: 1 });
    spot.run(); await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
    expect(h.g.addStars).toHaveBeenCalledWith(MYSTERY_REWARD, expect.any(THREE.Vector3));
    expect(h.g.ws.mystery).toMatchObject({ day: '2026-11-20', solved: [s.id] });
    expect(spot.on()).toBe(false);
    expect(m.unsolved()).toBe(held);                       // the same array, one star fewer
    expect(m.unsolved()).toHaveLength(MYSTERY_COUNT - 1);
    expect(h.lines.filter((k) => k === 'mystery_found')).toHaveLength(2);
  });

  it('the stars solved over the days (the explorer\'s key, ws.mysteryTotal): +1 a star, once per star and day', async () => {
    mysteryHold.day = '2026-11-20';
    const h = host();
    // before the key: the day's solved are counted in with the first one after it
    h.g.ws.mystery = { day: '2026-11-20', solved: [7] };
    const m = createMystery(h.g, geo, h.stage), late = createMystery(h.g, geo, h.stage);
    const s = m.today.find((x) => !x.solved)!, i = m.today.indexOf(s);
    m.spots.find((p) => p.pos === s.pos)!.run(); await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
    expect(h.g.ws.mysteryTotal).toBe(2);
    expect(h.g.save.stash).toEqual({ stardust: 1 });       // star dust for the cauldron, one a star solved
    // the same star opened again the same day by a view that placed it before it was solved (the flowers moved when
    // English goes off): its task is played, but nothing is counted twice
    h.lines.length = 0;
    late.spots.find((p) => p.pos === late.today[i].pos)!.run(); await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
    expect(h.g.ws.mysteryTotal).toBe(2);
    expect(h.g.save.stash).toEqual({ stardust: 1 });
    expect(h.g.ws.mystery!.solved.filter((id) => id === s.id)).toHaveLength(1);
    m.dispose(); late.dispose();
  });

  it('the task is of the star\'s kind, on the level of its skill', async () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), m = createMystery(h.g, geo, h.stage);
    for (const [i, s] of m.today.entries()) { m.spots[i].run(); await vi.waitFor(() => expect(h.asked).toHaveLength(i + 1)); expect(h.asked[i]).toBe(s.step); }
  });

  describe('golden stars (Season 2, part I): once Pip is met, while English is on', () => {
    const DAY = '2026-11-20';
    const met = (english = true) => { const s = defaultSave(); s.pip.met = true; s.english = english; return s; };
    const kinds = (m: { today: readonly { kind: string }[] }) => m.today.map((s) => s.kind);
    const golden = (m: { today: readonly { kind: string }[] }) => kinds(m).filter((k) => k === 'gold').length;

    it('before the meeting and with English off: the ten of a plain day, none golden', () => {
      mysteryHold.day = DAY;
      const plain = dailyStars('fairy', DAY, SPOTS.length).map((s) => s.kind);
      for (const save of [defaultSave(), met(false)]) {
        const h = host(save), m = createMystery(h.g, geo, h.stage);
        expect(kinds(m)).toEqual(plain);
        expect(golden(m)).toBe(0);
      }
    });

    it('Pip met, English on: three of the ten are golden, each star at its place of the plain day, the golden glow gold', () => {
      mysteryHold.day = DAY;
      const h = host(met()), m = createMystery(h.g, geo, h.stage);
      expect(kinds(m)).toEqual(dailyStars('fairy', DAY, SPOTS.length, true).map((s) => s.kind));
      expect([golden(m), m.today.length, m.spots.length]).toEqual([3, MYSTERY_COUNT, MYSTERY_COUNT]);
      const plain = dailyStars('fairy', DAY, SPOTS.length);
      m.today.forEach((s, i) => { expect([s.pos.x, s.pos.z]).toEqual([SPOTS[plain[i].spot].x, SPOTS[plain[i].spot].z]); });
      const mesh = h.g.scene.children[0] as THREE.InstancedMesh, c = new THREE.Color();
      m.today.forEach((s, i) => { mesh.getColorAt(i, c); expect('#' + c.getHexString()).toBe(MYSTERY_COLOR[s.kind]); });
      expect(MYSTERY_COLOR.gold).toBe('#ffd54a');
    });

    it('a golden star, the English words the weakest: their task on their level, recorded to them and to nothing else', async () => {
      mysteryHold.day = DAY;
      const save = met();
      // the English words on level 3, their fast climb over: two clean solves in a row are a step up; the phrases and
      // reading English all clean - the words are the weakest (step 3: a golden star plays the weakest, ./mystery.ts goldStep)
      Object.assign((save.skills.en_words ??= statOf(save, 'en_words')), { level: 3, streak: 0, settled: true, tasks: 10, first: 5 });
      for (const k of ['en_phrases', 'en_read'] as const) Object.assign((save.skills[k] ??= statOf(save, k)), { tasks: 5, first: 5 });
      const before = JSON.stringify([save.skills.add, save.skills.sub, save.skills.pattern, save.skills.compare]);
      const h = host(save), m = createMystery(h.g, geo, h.stage);
      h.setAnswer({ solved: true, wrong: 0 });
      const gold = m.today.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === 'gold');
      expect(gold).toHaveLength(3);
      for (const [n, { s, i }] of gold.entries()) {
        m.spots[i].run();
        await vi.waitFor(() => expect(h.lines.filter((k) => k === 'mystery_won')).toHaveLength(n + 1));
        expect(['en_tap', 'en_count']).toContain(h.asked[n]);
        expect(h.asked[n]).toBe(s.step);
      }
      expect(h.levels).toEqual([3, 3, 4]);                    // each on the level of the moment
      expect(save.skills.en_words.tasks).toBe(13);
      expect(JSON.stringify([save.skills.add, save.skills.sub, save.skills.pattern, save.skills.compare])).toBe(before);
      expect(h.g.addStars).toHaveBeenCalledTimes(3);
      expect(h.g.addStars).toHaveBeenCalledWith(MYSTERY_REWARD, expect.any(THREE.Vector3));
    });

    it('a golden star, the phrases the weakest: "give me what I ask" or "answer the guest", recorded to the phrases', async () => {
      mysteryHold.day = DAY;
      const save = met();
      Object.assign((save.skills.en_words ??= statOf(save, 'en_words')), { tasks: 5, first: 5 });
      const h = host(save), m = createMystery(h.g, geo, h.stage);
      h.setAnswer({ solved: true, wrong: 0 });
      const i = m.today.findIndex((s) => s.kind === 'gold');
      m.spots[i].run();
      await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
      expect(['en_give', 'en_talk']).toContain(h.asked[0]);
      expect(save.skills.en_phrases.tasks).toBe(1);
      expect(save.skills.en_words.tasks).toBe(5);
    });

    it('the first golden star of a game: Pip\'s «A golden star!» and the cat\'s word of the golden stars before its task, once', async () => {
      mysteryHold.day = DAY;
      const save = met();
      const h = host(save), m = createMystery(h.g, geo, h.stage);
      h.setAnswer({ solved: true, wrong: 0 });
      const gold = m.today.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === 'gold');
      m.spots[gold[0].i].run();
      await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
      expect(h.lines.slice(0, 3)).toEqual(['mystery_found', 'en pip_star', 'pip_cat_star']);
      expect(save.pip.told).toEqual(['pip_cat_star']);
      expect(h.g.persist).toHaveBeenCalled();
      m.spots[gold[1].i].run();
      await vi.waitFor(() => expect(h.lines.filter((k) => k === 'mystery_won')).toHaveLength(2));
      expect(h.lines.filter((k) => k === 'en pip_star' || k === 'pip_cat_star')).toHaveLength(2);
    });

    it('the parent turns English off in the middle of the day: at the next frame no star is golden, none has moved, a solved one stays solved; on again - golden again', async () => {
      mysteryHold.day = DAY;
      const save = met();
      const h = host(save), m = createMystery(h.g, geo, h.stage);
      m.update(0, true);
      const places = m.today.map((s) => [s.pos.x, s.pos.z]), withGold = kinds(m);
      m.spots[0].run(); await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
      save.english = false;
      m.update(1, true);
      expect(golden(m)).toBe(0);
      expect(kinds(m)).toEqual(dailyStars('fairy', DAY, SPOTS.length).map((s) => s.kind));
      expect(m.today.map((s) => [s.pos.x, s.pos.z])).toEqual(places);
      expect(m.today.map((s) => s.solved)).toEqual([true, ...Array(MYSTERY_COUNT - 1).fill(false)]);
      expect(m.unsolved()).toHaveLength(MYSTERY_COUNT - 1);
      expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(1);       // the line of the day is not said again
      save.english = true;
      m.update(2, true);
      expect(kinds(m)).toEqual(withGold);
      expect(m.today[0].solved).toBe(true);
    });

    it('she meets Pip in the middle of the day: the stars of the world she is in turn golden at the next frame', () => {
      mysteryHold.day = DAY;
      const save = defaultSave();
      const h = host(save), m = createMystery(h.g, geo, h.stage);
      m.update(0, true);
      expect(golden(m)).toBe(0);
      save.pip.met = true;
      m.update(1, true);
      expect(golden(m)).toBe(3);
    });

    it('the lever of every place is as it was: the kinds in turn, none golden', () => {
      mysteryHold.day = DAY; mysteryHold.all = true;
      const h = host(met()), m = createMystery(h.g, geo, h.stage);
      expect(m.today).toHaveLength(SPOTS.length);
      expect(golden(m)).toBe(0);
    });
  });

  it('a new day: other places, nothing solved; the line of the day once a day, when she is free to move', async () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), m = createMystery(h.g, geo, h.stage);
    m.update(0, false);
    expect(h.lines).not.toContain('mystery_day');
    m.update(0, true); m.update(1, true);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(1);
    m.spots[0].run(); await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
    const before = m.today.map((s) => s.spot);
    // the next entry into the world on the same day: the solved one stays solved, no line again
    const again = createMystery(h.g, geo, h.stage);
    again.update(2, true);
    expect(again.today[0].solved).toBe(true);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(1);
    mysteryHold.day = '2026-11-21';
    m.update(3, true);
    expect(m.today.map((s) => s.spot)).not.toEqual(before);
    expect(m.today.every((s) => !s.solved)).toBe(true);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(2);
  });

  it('the line of the day waits for a quiet moment: turned away it would be lost, so the day is not told until it is said', () => {
    mysteryHold.day = '2026-11-20';
    const h = host();
    let quiet = false;
    const m = createMystery(h.g, geo, h.stage, Date.now, () => quiet);
    // the cat speaks (a talk, the words after a task): free to move, the stars wait, the line is not asked for
    m.update(0, true); m.update(1, true);
    expect(h.lines).not.toContain('mystery_day');
    expect(mysteryOf(h.g.ws, '2026-11-20').told).toBeFalsy();
    expect(h.g.persist).not.toHaveBeenCalled();
    // the stars are there all the same, and can be opened
    expect(m.unsolved()).toHaveLength(MYSTERY_COUNT);
    // the next quiet moment of the day: said, once, and the day is told and stored
    quiet = true;
    m.update(2, true); m.update(3, true);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(1);
    expect(mysteryOf(h.g.ws, '2026-11-20').told).toBe(true);
    expect(h.g.persist).toHaveBeenCalledTimes(1);
    // a quiet moment is not enough while she cannot move (a scene): the next day waits for both
    mysteryHold.day = '2026-11-21';
    m.update(4, false);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(1);
    quiet = false; m.update(5, true);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(1);
    quiet = true; m.update(6, true);
    expect(h.lines.filter((k) => k === 'mystery_day')).toHaveLength(2);
  });

  it('by default the quiet moment is the planner\'s own: nothing sounds and a hint may start (src/core/voice.ts)', async () => {
    const voice = await import('../core/voice');
    expect([voice.speaking(), voice.willSay('hint')]).toEqual([false, true]);      // silence, no task open: the tests above
    voice.beginTask();
    try {
      mysteryHold.day = '2026-11-22';
      const h = host(), m = createMystery(h.g, geo, h.stage);
      m.update(0, true);
      expect([voice.willSay('hint'), h.lines.includes('mystery_day'), !!mysteryOf(h.g.ws, '2026-11-22').told]).toEqual([false, false, false]);
      voice.endTask();
      m.update(1, true);
      expect([h.lines.includes('mystery_day'), mysteryOf(h.g.ws, '2026-11-22').told]).toEqual([true, true]);
    } finally { voice.endTask(); }
    const source = (await import('./mystery-stars.ts?raw')).default as string;
    expect(source).toContain("quiet: () => boolean = () => !speaking() && willSay('hint')");
  });

  it('each star glows its own colour: the instance colour multiplies the glow, under the define three.js gives the fragment', () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), m = createMystery(h.g, geo, h.stage);
    const mesh = h.g.scene.children[0] as THREE.InstancedMesh, mat = mesh.material as THREE.MeshStandardMaterial;
    const sh = { fragmentShader: THREE.ShaderLib.standard.fragmentShader, vertexShader: '', uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer);
    expect(sh.fragmentShader).toMatch(/#include <emissivemap_fragment>\n#ifdef USE_COLOR\n\s*totalEmissiveRadiance \*= vColor;/);
    const c = new THREE.Color();
    m.today.forEach((s, i) => { mesh.getColorAt(i, c); expect('#' + c.getHexString()).toBe(MYSTERY_COLOR[s.kind]); });
  });

  it('held by the walkthrough\'s lever: no stars, no spots, no line', () => {
    mysteryHold.held = true;
    const h = host(), m = createMystery(h.g, geo, h.stage);
    m.update(0, true);
    expect(m.today).toHaveLength(0);
    expect(m.spots).toHaveLength(0);
    expect(h.lines).toEqual([]);
    // the scene is the same held or not (tools/worlds.mjs compares a world built again with the first time): the mesh is
    // there, drawing nothing
    const mesh = h.g.scene.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
    expect(mesh?.count).toBe(0);
    mysteryHold.held = false; mysteryHold.day = '2026-11-20';
    const free = host(), f = createMystery(free.g, geo, free.stage);
    expect(free.g.scene.children.length).toBe(h.g.scene.children.length);
    f.dispose();
  });

  const meshOf = (g: { scene: THREE.Scene }) => g.scene.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;

  it('without showR (the first world) they are drawn wherever she is', () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), m = createMystery(h.g, geo, h.stage);
    h.g.hero.root.position.set(1000, 0, 1000);
    m.update(0, false);
    expect(meshOf(h.g).visible).toBe(true);
    expect(m.drawn).toBe(true);
  });

  it('with showR: drawn only while an unsolved one is that near her; the compass and the glimmer see them all the same', async () => {
    mysteryHold.day = '2026-11-20';
    const h = host(); (h.g.world as { mystery: object }).mystery = { spots: SPOTS, showR: 12 };
    const m = createMystery(h.g, geo, h.stage), mesh = meshOf(h.g);
    h.g.hero.root.position.set(1000, 0, 1000);
    m.update(0, false);
    expect([mesh.visible, m.drawn]).toEqual([false, false]);
    expect(m.unsolved()).toHaveLength(MYSTERY_COUNT);
    expect(m.spots).toHaveLength(MYSTERY_COUNT);
    const s = m.today[0];
    h.g.hero.root.position.set(s.pos.x + 11.9, 0, s.pos.z);
    m.update(0, false);
    expect([mesh.visible, m.drawn]).toEqual([true, true]);
    h.g.hero.root.position.set(s.pos.x + 12.1, 0, s.pos.z);
    m.update(0, false);
    // no other star of the day is as near (the places are 10 m apart), so none is drawn
    const others = m.today.slice(1).some((o) => Math.hypot(o.pos.x - s.pos.x - 12.1, o.pos.z - s.pos.z) < 12);
    expect(mesh.visible).toBe(others);
    // solved, it no longer calls the mesh up near it
    await new Promise<void>((done) => { m.spots[0].run(); setTimeout(done, 0); });
    await Promise.resolve();
    expect(m.today[0].solved).toBe(true);
    h.g.hero.root.position.set(s.pos.x, 0, s.pos.z);
    m.update(0, false);
    const unsolvedNear = m.today.some((o) => !o.solved && Math.hypot(o.pos.x - s.pos.x, o.pos.z - s.pos.z) < 12);
    expect(mesh.visible).toBe(unsolvedNear);
    expect(m.unsolved()).toHaveLength(MYSTERY_COUNT - 1);
  });

  it('the lever all: a star at every place of the world, the mesh made big enough; let go - the ten of the day again', () => {
    mysteryHold.day = '2026-11-20';
    const many = Array.from({ length: 30 }, (_, i) => ({ x: (i % 6) * 10, z: Math.floor(i / 6) * 10 }));
    const h = host(); (h.g.world as { mystery: object }).mystery = { spots: many };
    const m = createMystery(h.g, geo, h.stage), mesh = meshOf(h.g);
    expect(m.today).toHaveLength(MYSTERY_COUNT);
    mysteryHold.all = true;
    m.update(0, false);
    expect(m.today).toHaveLength(30);
    expect(m.today.map((s) => s.spot)).toEqual(many.map((_, i) => i));
    expect(new Set(m.today.map((s) => s.kind)).size).toBe(3);
    expect(mesh.count).toBe(30);
    expect(mesh.instanceMatrix.count).toBe(30);
    mysteryHold.all = false;
    m.update(0, false);
    expect(m.today).toHaveLength(MYSTERY_COUNT);
    // a world of fewer places than ten a day keeps the mesh of ten
    const few = host(); (few.g.world as { mystery: object }).mystery = { spots: SPOTS.slice(0, 5) };
    expect(meshOf((createMystery(few.g, geo, few.stage), few.g)).instanceMatrix.count).toBe(MYSTERY_COUNT);
  });
});

describe('what a golden star plays once opened (step 3, PLAY-34)', () => {
  const played = (tasks: number, first: number) => ({ level: 2, streak: 0, tasks, first, errors: tasks - first });
  const rngs = Array.from({ length: 60 }, (_, i) => mulberry32(i + 1));

  it('the weakest open English skill: the words keep the step the day drew; the phrases "give" or "answer"; reading English its step', () => {
    const s = defaultSave();
    s.skills.en_words = played(10, 9); s.skills.en_phrases = played(10, 3);
    expect(new Set(rngs.map((r) => goldStep(s, 'en_tap', r)))).toEqual(new Set(['en_give', 'en_talk']));
    s.skills.en_phrases = played(10, 10);
    expect(new Set(rngs.map((r) => goldStep(s, 'en_count', r)))).toEqual(new Set(['en_count']));
    // reading English opens on level 3 of the words; never played - the weakest
    s.skills.en_words = { ...played(10, 9), level: 3 };
    expect(new Set(rngs.map((r) => goldStep(s, 'en_tap', r)))).toEqual(new Set(['en_read']));
  });

  it('reading English closed: never its step', () => {
    const s = defaultSave();
    expect(rngs.map((r) => goldStep(s, 'en_tap', r)).every((x) => x !== 'en_read')).toBe(true);
  });
});

describe('the short adventure of a golden star (step 3, ./star-trail.ts)', () => {
  afterEach(() => { mysteryHold.held = false; mysteryHold.day = null; mysteryHold.all = false; });
  const geo = new THREE.BoxGeometry();

  it('the first golden star solved: Pip names the place of his gift; she comes to it - found, his word; the next golden star that day starts none', async () => {
    mysteryHold.day = '2026-11-20';
    const save = defaultSave();
    save.pip = { ...save.pip, met: true, told: ['pip_cat_star'] };      // the first golden star's word said before (its own test)
    const h = host(save), said: string[] = [];
    Object.assign(h.g.world, { readPlaces: READ_PLACES });
    Object.assign(h.g.speech, { english: async (id: string) => { said.push(id); } });
    const m = createMystery(h.g, geo, h.stage);
    h.setAnswer({ solved: true, wrong: 0 });
    const golds = m.today.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === 'gold');
    m.spots[golds[0].i].run();
    await vi.waitFor(() => expect(said).toHaveLength(1));
    const trail = trailOf(h.g.ws, '2026-11-20')!;
    expect(said[0]).toBe(`trail_fairy_${trail.place}`);
    const gift = h.g.scene.getObjectByName('trail-gift')!;
    const at = READ_PLACES.find((p) => p.id === trail.place)!;
    m.update(1, true);
    expect([gift.visible, Math.round(gift.position.x), Math.round(gift.position.z)]).toEqual([true, Math.round(at.x), Math.round(at.z)]);
    // a tap on Pip while the gift waits (src/game/pip-world.ts): the way again
    expect(trailHint.again!()).toBe(true);
    expect(said).toEqual([`trail_fairy_${trail.place}`, `trail_fairy_${trail.place}`]);
    // the other place: nothing
    const other = READ_PLACES.find((p) => p.id === trail.other)!;
    h.g.hero.root.position.set(other.x, 0, other.z);
    m.update(2, true);
    expect(trailOf(h.g.ws, '2026-11-20')!.found).toBe(false);
    // the place of the gift
    h.g.hero.root.position.set(at.x + 1, 0, at.z);
    m.update(3, true);
    await vi.waitFor(() => expect(said).toEqual([`trail_fairy_${trail.place}`, `trail_fairy_${trail.place}`, 'trail_found']));
    expect(trailOf(h.g.ws, '2026-11-20')!.found).toBe(true);
    expect(gift.visible).toBe(false);
    expect(trailHint.again!()).toBe(false);                 // found: a tap on Pip is his as always
    expect(h.g.addStars).toHaveBeenCalledTimes(1);          // the star's three; the adventure gives none
    await vi.waitFor(() => expect(m.spots[golds[1].i].on()).toBe(true));      // the scene of the gift over
    m.spots[golds[1].i].run();
    await vi.waitFor(() => expect(h.lines.filter((k) => k === 'mystery_won')).toHaveLength(2));
    expect(said).toHaveLength(3);
    m.dispose();
    expect(trailHint.again).toBeNull();
  });

  it('English off: the first star of the day of any colour, and the cat names the place by its recorded line; no Pip to tap', async () => {
    mysteryHold.day = '2026-11-20';
    const save = defaultSave();
    save.pip = { ...save.pip, met: true }; save.english = false;
    const h = host(save);
    Object.assign(h.g.world, { readPlaces: READ_PLACES });
    const m = createMystery(h.g, geo, h.stage);
    h.setAnswer({ solved: true, wrong: 0 });
    const other = m.today.findIndex((s) => s.kind !== 'gold');
    m.spots[other].run();
    await vi.waitFor(() => expect(h.lines.some((k) => k.startsWith('fairy_trail_'))).toBe(true));
    const trail = trailOf(h.g.ws, '2026-11-20')!;
    expect([trail.star, h.lines.filter((k) => k.startsWith('fairy_trail_'))]).toEqual([m.today[other].id, [`fairy_trail_${trail.place}`]]);
    expect(trailHint.again!()).toBe(false);
    m.dispose();
  });

  it('none before Pip is met; with English on, none from a star of another colour', async () => {
    mysteryHold.day = '2026-11-20';
    const h = host(), said: string[] = [];
    Object.assign(h.g.world, { readPlaces: READ_PLACES });
    Object.assign(h.g.speech, { english: async (id: string) => { said.push(id); } });
    const m = createMystery(h.g, geo, h.stage);
    h.setAnswer({ solved: true, wrong: 0 });
    m.spots[0].run();
    await vi.waitFor(() => expect(h.lines).toContain('mystery_won'));
    expect([trailOf(h.g.ws, '2026-11-20'), said]).toEqual([null, []]);
  });

  it('every place of reading of every world has both its lines: Pip\'s in English, the cat\'s recorded in the world\'s voice', () => {
    const clips = import.meta.glob<string[]>('../worlds/*/clips.json', { eager: true, import: 'default' });
    const worlds = WORLDS.filter((w) => w.readPlaces?.length);
    expect(worlds.map((w) => w.id).sort()).toEqual(['fairy', 'forest', 'sea', 'sky', 'sweet']);
    for (const w of worlds) for (const p of w.readPlaces!) {
      const pip = trailLine(w.id, p.id, true), cat = trailLine(w.id, p.id, false);
      expect(EN.has(pip), pip).toBe(true);
      // the valley's are the core's (src/s2/strings-tasks.ts), a next world's are its own
      const spoken: Record<string, string> = w.id === 'fairy' ? taskStrings.spoken : w.strings.spoken;
      const recorded: readonly string[] = w.id === 'fairy' ? CORE_CLIPS : clips[`../worlds/${w.id}/clips.json`] ?? [];
      expect([Object.hasOwn(spoken, cat), recorded.includes(cat)], cat).toEqual([true, true]);
    }
  });
});

