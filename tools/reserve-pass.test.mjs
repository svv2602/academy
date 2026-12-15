// The pure parts of tools/reserve-pass.mjs: the environment of the published reserve's walkthrough and the check of its
// report (the part "reserve" of tools/worlds.mjs once «Заповідник» is published; piece 10 of docs/worlds/world-6.md).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as grey from './reserve-grey.mjs';
import { LATE_STEPS, LATE_TIMEOUT_MS, NEED, PASS_KINDS, PASS_TIMEOUT_MS, RESERVE, SECRETS, WORLD_SKILLS, lateEnv, lateProblems, lateTimeoutMs, passEnv, passProblems, passTimeoutMs } from './reserve-pass.mjs';
import { readNeed } from './world-pass.mjs';

const DAYS = { sapling: { stages: [2, 3], measures: 2, mark: '3:ok', under: true }, camera: { lands: ['forest', 'polar'], compares: 2, mark: 'polar:seen' } };
const ENTRY = { home: true, glade: true, closed: true, open: true, back: true };

/** A report of a walkthrough that came to its end: every chain, the tour, both feathers, the finale, the tasks, the days, the way in. */
function report() {
  const items = [
    { id: 'story_intro', kind: 'scene', how: 'tap' }, { id: 'story_feather', kind: 'scene', how: 'tap' },
    ...['burmylo', 'leleka', 'shustriachka', 'povilna', 'kovzanchyk'].map((id) => ({ id, kind: 'chain', how: 'act' })),
    { id: 'toured', kind: 'flyover', how: 'auto' }, { id: 'feather_clock', kind: 'part', how: 'act' }, { id: 'feather_rink', kind: 'part', how: 'act' },
    // the secrets and the pet of piece 8 and piece 6
    ...SECRETS.map((id) => ({ id, kind: 'secret', how: 'act' })), { id: 'pet', kind: 'pet', how: 'act' },
    { id: 'final', kind: 'finale', how: 'act' },
  ];
  return { world: RESERVE, size: 'mobile', online: true, need: readNeed(NEED).label, items, order: items.filter((i) => i.kind !== 'part').map((i) => i.id),
    worldTasks: ['burmylo 1', 'leleka 0', 'povilna 0 feeding 1', 'povilna 0 feeding 2', 'povilna 0', 'kovzanchyk 0'],
    worldSkills: { ...WORLD_SKILLS, 'povilna 0 feeding 1': 'time', 'povilna 0 feeding 2': 'time' }, skipped: 'late', late: [], heard: grey.reserveSpoken().filter((k) => !grey.LATE_LINES.includes(k)).map((k) => `reserve/${k}`) };
}

describe('tools/reserve-pass.mjs', () => {
  it('plays the reserve in the phone size with the network and the voice, held to the numbers of the template', () => {
    expect(passEnv({ E2E_GL: 'gl', E2E_ONLY: 'shop' }, '/x/pass.json')).toEqual({ E2E_GL: 'gl', E2E_WORLD: 'reserve', E2E_WORLD_NEED: 'template', E2E_WORLD_OUT: '/x/pass.json', E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' });
    expect(grey.passEnv({}, '/x').E2E_WORLD_NEED).toBe('grey');
    expect(passTimeoutMs({})).toBe(PASS_TIMEOUT_MS);
    expect(passTimeoutMs({ E2E_RUN_TIMEOUT_MS: '1000' })).toBe(1000);
  });

  it('the world\'s lists are the grey build\'s, one list for both', () => {
    expect([PASS_KINDS, PASS_TIMEOUT_MS]).toEqual([grey.PASS_KINDS, grey.PASS_TIMEOUT_MS]);
    // the secrets the world lays (src/worlds/reserve/secrets.ts RESERVE_SECRETS)
    const src = readFileSync(new URL('../src/worlds/reserve/secrets.ts', import.meta.url), 'utf8');
    const ids = /export const CHEST_FLAG = '([^']+)', AURORA_FLAG = '([^']+)', NEST_FLAG = '([^']+)', MIRAGE_FLAG = '([^']+)'/.exec(src);
    expect(SECRETS).toEqual(ids?.slice(1));
  });

  it('a walkthrough that came to its end has nothing wrong; one checked against a grey build\'s numbers is not enough', () => {
    expect(passProblems(report())).toEqual([]);
    expect(passProblems({ ...report(), need: readNeed('grey').label }).join('; ')).toContain('its description was checked against');
  });

  it('says what is missing: a task in the world written to another skill, the late steps not left to their part', () => {
    expect(passProblems(null)).toHaveLength(1);
    const r = report();
    r.worldSkills = { ...r.worldSkills, 'povilna 0': 'add' };
    delete r.skipped;
    expect(passProblems(r)).toEqual([
      'the task in the world "povilna 0" recorded the skill "add", "time" expected',
      'the walkthrough did not leave the late steps to the part "reserve-late" (E2E_WORLD_SKIP=late)',
    ]);
  });

  it('the late steps: from the save done, every step played, the days and the way in as they must be, their lines heard', () => {
    expect(lateEnv({}, '/x/l.json')).toMatchObject({ E2E_WORLD: 'reserve', E2E_WORLD_ONLY: 'late', E2E_WORLD_SKIP: '', E2E_WORLD_OUT: '/x/l.json' });
    expect(lateTimeoutMs({})).toBe(LATE_TIMEOUT_MS);
    const late = { world: RESERVE, size: 'mobile', online: true, only: 'late', late: [...LATE_STEPS], check: { days: DAYS, entry: ENTRY }, heard: grey.LATE_LINES.map((k) => `reserve/${k}`) };
    expect(lateProblems(late)).toEqual([]);
    expect(lateProblems(null)).toHaveLength(1);
    expect(lateProblems({ ...late, late: LATE_STEPS.filter((k) => k !== 'entry'), check: { days: { ...DAYS, sapling: null } }, heard: late.heard.slice(1) })).toEqual([
      'the late step "entry" was not played',
      'the sapling\'s days were not walked',
      'the walkthrough reported nothing of the way in from the glade (step 4g: __game.reserveMap)',
      `1 line(s) of the reserve were never heard in the pass: ${grey.LATE_LINES[0]}`,
    ]);
  });
});
