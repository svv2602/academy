import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FEATHER_KINDS, LATE_LINES, ONE_FEATHER, PARTS_IN_WORLD, feathersProblems, heardProblems, reserveSpoken, UNHEARD_OK, PASS_KINDS, PASS_TIMEOUT_MS, RESERVE, daysProblems, entryProblems, passEnv, passProblems, passTimeoutMs, readArgs, routeLegs } from './reserve-grey.mjs';

const DAYS = { sapling: { stages: [2, 3], measures: 2, mark: '3:ok', under: true }, camera: { lands: ['forest', 'polar'], compares: 2, mark: 'polar:seen' } };
const ENTRY = { home: true, glade: true, closed: true, open: true, back: true };

describe('tools/reserve-grey.mjs: the grey build of «Заповідник»', () => {
  it('reads its arguments and names a mistake', () => {
    expect(readArgs([])).toMatchObject({ q: 2, pass: true, measure: true, budget: false, built: false });
    expect(readArgs(['--budget'])).toMatchObject({ budget: true, pass: false });
    expect(readArgs(['--q', '5']).error).toBe('--q takes 0, 1 or 2');
    expect(readArgs(['--frob']).error).toBe('unknown argument "--frob"');
  });

  it('plays the reserve by its description, as a grey build, with its own report', () => {
    expect(passEnv({ A: '1' }, 'r.json')).toEqual({ A: '1', E2E_WORLD: RESERVE, E2E_WORLD_NEED: 'grey', E2E_WORLD_OUT: 'r.json', E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' });
    expect(passTimeoutMs({})).toBe(PASS_TIMEOUT_MS);
    expect(passTimeoutMs({ E2E_RUN_TIMEOUT_MS: '1000' })).toBe(1000);
    expect(PASS_KINDS).toEqual(['chain', 'scene', 'flyover', 'secret', 'pet', 'finale']);
    expect(passProblems(null).length).toBeGreaterThan(0);
    // step 1 plays no task in the world: a whole pass without one is right; fewer feathers in the description is not
    const items = [...['burmylo', 'leleka'].map((id) => ({ id, kind: 'chain' })), { id: 'intro', kind: 'scene' }, { id: 'flyover', kind: 'flyover' }, { id: 'aurora', kind: 'secret' }, { id: 'pet', kind: 'pet' }, { id: 'final', kind: 'finale' }, { id: 'f1', kind: 'part' }, { id: 'f2', kind: 'part' }];
    const heard = reserveSpoken().filter((k) => !LATE_LINES.includes(k)).map((k) => `reserve/${k}`);
    const report = { world: RESERVE, size: 'mobile', online: true, items, order: items.map((i) => i.id), worldTasks: [], skipped: 'late', late: [], heard };
    expect(passProblems({ ...report, late: ['days'] })).toEqual(['the walkthrough played the late steps days: they are the part "reserve-late"\'s']);
    expect(passProblems(report)).toEqual([]);
    expect(passProblems({ ...report, items: items.slice(0, -1) })).toEqual(['the description has 1 part(s) of the artifact in the world, 2 expected']);
  });

  it('holds the days walked by the lever and the way in from the glade (piece 10)', () => {
    expect(daysProblems(DAYS)).toEqual([]);
    expect(entryProblems(ENTRY)).toEqual([]);
    expect(daysProblems(null)).toHaveLength(1);
    expect(entryProblems(undefined)).toHaveLength(1);
    expect(daysProblems({ sapling: { ...DAYS.sapling, stages: [2], measures: 1, mark: '2:ok', under: false }, camera: null })).toEqual([
      'the sapling grew through stages [2], [2,3] expected', 'the sapling\'s questions took 1 task(s) of the measures, 2 expected',
      'the sapling\'s mark is "2:ok", "3:ok" expected', 'the oak gives shade, Shustriachka does not live under it', 'the trail camera\'s days were not walked']);
    expect(daysProblems({ ...DAYS, camera: { ...DAYS.camera, compares: 1, mark: 'polar:set' } })).toEqual([
      'the trail camera\'s two rounds took 1 task(s) of «Порівняння», 2 expected', 'the trail camera\'s mark is "polar:set", "polar:seen" expected']);
    expect(entryProblems({ ...ENTRY, closed: false, back: false })).toEqual(['the glade\'s wicket to the reserve is open before the Sky Islands are done', 'the glade\'s wicket did not take her back to the reserve']);
  });

  it('expects as many feathers in the world as the world lays (src/worlds/reserve/index.ts FEATHERS)', () => {
    const src = readFileSync(new URL('../src/worlds/reserve/index.ts', import.meta.url), 'utf8');
    const feathers = /export const FEATHERS[^=]*= \[([\s\S]*?)\n\]/.exec(src);
    expect(feathers, 'FEATHERS of the reserve').not.toBeNull();
    expect([...feathers[1].matchAll(/owner: '/g)]).toHaveLength(PARTS_IN_WORLD);
  });

  it('the creatures by the feathers: what each step must show, and a word for each that does not', () => {
    expect(feathersProblems(FEATHER_KINDS)).toEqual([]);
    expect(String(ONE_FEATHER)).toBe(/export const PART_MAGIC = ([0-9.]+);/.exec(readFileSync(new URL('../src/game/magic.ts', import.meta.url), 'utf8'))?.[1]);
    expect(feathersProblems(null)).toEqual(['the creatures were not read']);
    expect(feathersProblems([['gull', 'lark'], ...FEATHER_KINDS.slice(1)])).toEqual(['a new save: ["gull","lark"], [] expected']);
  });

  it('walks each leg of the route once', () => {
    expect(routeLegs(['yard', 'forest', 'steppe', 'yard', 'forest'])).toEqual([['yard', 'forest'], ['forest', 'steppe'], ['steppe', 'yard']]);
  });

  it('holds the lines of the reserve the pass heard: each spoken line but those it may not bring about', () => {
    const spoken = reserveSpoken();
    // the world's lines: the residents', the deeds', the cat's (docs/worlds/world-6-lines.md, the glade's line apart)
    expect(spoken).toContain('burmylo_hi');
    expect(spoken).toContain('reserve_magic_5');
    expect(spoken.length).toBeGreaterThan(90);
    // each line excused is one of the world's, with why
    for (const [k, why] of Object.entries(UNHEARD_OK)) { expect(spoken, k).toContain(k); expect(why.length, k).toBeGreaterThan(10); }
    const all = spoken.map((k) => `reserve/${k}`);
    expect(heardProblems(all)).toEqual([]);
    // the late steps' own lines are the world's, and the whole walkthrough does not wait for them
    for (const k of LATE_LINES) expect(spoken).toContain(k);
    expect(heardProblems(all.filter((c) => !LATE_LINES.includes(c.split('/').pop())))).toEqual([]);
    // a resident's clip is its line: the voice is cut off by the walkthrough (tools/shot.mjs __clip)
    expect(heardProblems(null)).toHaveLength(1);
    const left = spoken.find((k) => !(k in UNHEARD_OK));
    expect(heardProblems(all.filter((c) => c !== `reserve/${left}`))).toEqual([`1 line(s) of the reserve were never heard in the pass: ${left}`]);
    expect(heardProblems([...all, 'reserve/not_a_line'])).toEqual([]);
  });
});

