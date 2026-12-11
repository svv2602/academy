import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARTS_IN_WORLD, PASS_KINDS, PASS_TIMEOUT_MS, RESERVE, passEnv, passProblems, passTimeoutMs, readArgs, routeLegs } from './reserve-grey.mjs';

describe('tools/reserve-grey.mjs: the grey build of «Заповідник»', () => {
  it('reads its arguments and names a mistake', () => {
    expect(readArgs([])).toMatchObject({ q: 2, pass: true, measure: true, budget: false, built: false });
    expect(readArgs(['--budget'])).toMatchObject({ budget: true, pass: false });
    expect(readArgs(['--q', '5']).error).toBe('--q takes 0, 1 or 2');
    expect(readArgs(['--frob']).error).toBe('unknown argument "--frob"');
  });

  it('plays the reserve by its description, as a grey build, with its own report', () => {
    expect(passEnv({ A: '1' }, 'r.json')).toEqual({ A: '1', E2E_WORLD: RESERVE, E2E_WORLD_NEED: 'grey', E2E_WORLD_OUT: 'r.json', E2E_ONLY: '', E2E_MUTE: '0' });
    expect(passTimeoutMs({})).toBe(PASS_TIMEOUT_MS);
    expect(passTimeoutMs({ E2E_RUN_TIMEOUT_MS: '1000' })).toBe(1000);
    expect(PASS_KINDS).toEqual(['chain', 'flyover', 'finale']);
    expect(passProblems(null).length).toBeGreaterThan(0);
    // step 1 plays no task in the world: a whole pass without one is right; fewer feathers in the description is not
    const items = [...['burmylo', 'leleka'].map((id) => ({ id, kind: 'chain' })), { id: 'flyover', kind: 'flyover' }, { id: 'final', kind: 'finale' }, { id: 'f1', kind: 'part' }, { id: 'f2', kind: 'part' }];
    const report = { world: RESERVE, size: 'mobile', online: true, items, order: items.map((i) => i.id), worldTasks: [] };
    expect(passProblems(report)).toEqual([]);
    expect(passProblems({ ...report, items: items.slice(0, -1) })).toEqual(['the description has 1 part(s) of the artifact in the world, 2 expected']);
  });

  it('expects as many feathers in the world as the world lays (src/worlds/reserve/index.ts FEATHERS)', () => {
    const src = readFileSync(new URL('../src/worlds/reserve/index.ts', import.meta.url), 'utf8');
    const feathers = /export const FEATHERS[^=]*= \[([\s\S]*?)\n\]/.exec(src);
    expect(feathers, 'FEATHERS of the reserve').not.toBeNull();
    expect([...feathers[1].matchAll(/owner: '/g)]).toHaveLength(PARTS_IN_WORLD);
  });

  it('walks each leg of the route once', () => {
    expect(routeLegs(['yard', 'forest', 'steppe', 'yard', 'forest'])).toEqual([['yard', 'forest'], ['forest', 'steppe'], ['steppe', 'yard']]);
  });
});
