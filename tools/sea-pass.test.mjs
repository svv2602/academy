// The pure parts of tools/sea-pass.mjs: the environment of the sea's walkthrough and the check of its report, the part
// "sea" of tools/worlds.mjs (in the published build, a job of both workflows: it holds a publication).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { NEED, PASS_KINDS, PASS_TIMEOUT_MS, SEA, SECRETS, WORLD_SKILLS, passEnv, passProblems, passTimeoutMs } from './sea-pass.mjs';
import { readNeed } from './world-pass.mjs';
import { GREY_PARTS, PARTS, PUBLISH_PARTS } from './worlds.mjs';

/** A report of a walkthrough that came to its end: every chain, the tour, the pearls, the secrets, the finale. */
function report() {
  const items = [
    ...['khvylia', 'bulk', 'pantsyr', 'kleshnya', 'iskorka'].map((id) => ({ id, kind: 'chain', how: 'act' })),
    { id: 'toured', kind: 'flyover', how: 'auto' }, { id: 'pearl_reef', kind: 'part', how: 'walk' }, { id: 'pearl_ship', kind: 'part', how: 'act' },
    ...SECRETS.map((id) => ({ id, kind: 'secret', how: 'act' })), { id: 'bulchik', kind: 'pet', how: 'act' }, { id: 'final', kind: 'finale', how: 'act' },
    { id: 'story_intro', kind: 'scene', how: 'tap' }, { id: 'story_pearl', kind: 'scene', how: 'tap' },
  ];
  return { world: SEA, size: 'mobile', online: true, need: readNeed(NEED).label, items, order: items.filter((i) => i.kind !== 'part').map((i) => i.id),
    worldTasks: Object.keys(WORLD_SKILLS), worldSkills: { ...WORLD_SKILLS } };
}

describe('tools/sea-pass.mjs', () => {
  it('plays the sea in the phone size with the network and the voice, its report where it is asked', () => {
    expect(passEnv({ E2E_GL: 'gl', E2E_ONLY: 'shop' }, '/x/pass.json')).toEqual({ E2E_GL: 'gl', E2E_WORLD: 'sea', E2E_WORLD_NEED: 'template', E2E_WORLD_OUT: '/x/pass.json', E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_SEASONS: 'apart' });
  });

  it('a walkthrough that came to its end has nothing wrong', () => {
    expect(passProblems(report())).toEqual([]);
    expect(PASS_KINDS).toEqual(['chain', 'scene', 'flyover', 'secret', 'pet', 'finale']);
    // the sea is published: its description is held to the numbers of the world template, not to a grey build's
    expect(NEED).toBe('template');
    expect(passProblems({ ...report(), need: readNeed('grey').label }).join('; ')).toContain('its description was checked against');
    // Bulchik not found: the pass did no item of the kind "pet"
    const r = report();
    r.items = r.items.filter((i) => i.kind !== 'pet'); r.order = r.order.filter((id) => id !== 'bulchik');
    expect(passProblems(r).join('; ')).toContain('no item of kind "pet"');
  });

  it('says what is missing: no report, a secret not found, a pearl not in the description, a task in the world not played or written to another skill', () => {
    expect(passProblems(null)).toHaveLength(1);
    const r = report();
    r.order = r.order.filter((x) => x !== 'whale');
    r.items = r.items.filter((i) => i.id !== 'pearl_ship');
    r.worldTasks = ['khvylia 0'];
    r.worldSkills = { 'khvylia 0': 'count' };
    expect(passProblems(r)).toEqual([
      'the description has 1 part(s) of the artifact in the world, 2 expected',
      'the secret "whale" was not found by the pass',
      'the task in the world "khvylia 0" recorded the skill "count", "compose" expected',
      'the task in the world "pantsyr 0" was not played by the pass',
    ]);
  });

  it('has a limit of its own, twice the slowest walkthrough seen on the runner and inside the job, unless a run asks its own', () => {
    expect(passTimeoutMs({})).toBe(PASS_TIMEOUT_MS);
    expect(PASS_TIMEOUT_MS).toBeGreaterThanOrEqual(2 * 600000);
    expect(passTimeoutMs({ E2E_RUN_TIMEOUT_MS: '90000' })).toBe(90000);
    // tools/worlds.mjs plays the sea with it, not with the shared limit of the other walkthroughs
    const worlds = readFileSync(new URL('./worlds.mjs', import.meta.url), 'utf8');
    expect(worlds).toContain('(out) => seaPassEnv(process.env, out), seaPassTimeoutMs(process.env), seaPassProblems,');
  });

  it('is a part of tools/worlds.mjs of the published build since the sea was published: played before a publication too', () => {
    expect(PARTS).toContain('sea');
    expect(PUBLISH_PARTS).toContain('sea');
    expect(GREY_PARTS).not.toContain('sea');
    expect(PARTS).not.toContain('sea-grey');
  });
});
