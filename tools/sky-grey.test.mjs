// The pure parts of tools/sky-grey.mjs: its arguments, the walkthrough's environment and the check of its report,
// the time of the route. The run itself (a build, a browser) is not played here.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GREY_PARTS, PARTS, PUBLISH_PARTS } from './worlds.mjs';
import { GREY_BUILD } from './world-pass.mjs';
import { LANDMARK_NAMES, LEG_TARGET, PARTS_IN_WORLD, PASS_KINDS, PASS_TIMEOUT_MS, SECRETS, SKY, WORLD_SKILLS, passEnv, passProblems, passTimeoutMs, readArgs, routeSeconds, skyAutumnProblems, skySpringProblems, skyWinterProblems, SKY_SEASONS } from './sky-grey.mjs';

describe('tools/sky-grey.mjs', () => {
  it('has a limit of its own, twice the shared limit of a walkthrough, unless a run asks its own', () => {
    expect(passTimeoutMs({})).toBe(PASS_TIMEOUT_MS);
    expect(PASS_TIMEOUT_MS).toBeGreaterThanOrEqual(2 * 600000);
    expect(passTimeoutMs({ E2E_RUN_TIMEOUT_MS: '90000' })).toBe(90000);
    // tools/worlds.mjs plays the islands with it, not with the shared limit of the other walkthroughs
    const worlds = readFileSync(new URL('./worlds.mjs', import.meta.url), 'utf8');
    expect(worlds).toContain('(out) => skyPassEnv(process.env, out), skyPassTimeoutMs(process.env), skyPassProblems,');
  });

  it('reads its arguments: the chosen stretch 1.6 and q2 by default', () => {
    const o = readArgs([]);
    expect([o.scales, o.q, o.pass, o.measure]).toEqual([[1.6], 2, true, true]);
    expect(readArgs(['--scales', '1,1.6']).scales).toEqual([1, 1.6]);
    expect(readArgs(['--no-pass', '--no-measure'])).toMatchObject({ pass: false, measure: false });
    expect(readArgs(['--scales', '9']).error).toContain('--scales');
    expect(readArgs(['--q', '3']).error).toContain('--q');
    expect(readArgs(['--x']).error).toBe('unknown argument "--x"');
    // the season of the measures (WORLD-31): the summer when not named
    expect(readArgs([]).season).toBe('summer');
    expect(readArgs(['--season', 'winter']).season).toBe('winter');
    expect(readArgs(['--season', 'spring']).season).toBe('spring');
    expect(readArgs(['--season', 'monsoon']).error).toContain('--season');
    expect(SKY_SEASONS[0]).toBe('summer');
  });

  it('plays the islands by their description as a grey build, online, with the voice', () => {
    expect(passEnv({ KEEP: '1' }, '/r.json')).toEqual({ KEEP: '1', E2E_WORLD: 'sky', E2E_WORLD_NEED: 'grey', E2E_WORLD_OUT: '/r.json', E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' });
    // every kind a grey build must have is one the pass must have done itself, but the parts it takes inside the chains;
    // and the secrets and the pet the islands have (PLAY-07, PLAY-09), as the Sweet Land's
    expect([...PASS_KINDS.filter((k) => !['secret', 'scene', 'pet'].includes(k)), 'part'].sort()).toEqual(Object.entries(GREY_BUILD).filter(([, n]) => n > 0).map(([k]) => k).sort());
    expect(PASS_KINDS).toEqual(expect.arrayContaining(['secret', 'scene', 'pet']));
    expect(SECRETS).toEqual(['sky_chest', 'rainbow_slide', 'cloud_shapes', 'dragon_nest']);
    expect(PARTS_IN_WORLD).toBe(GREY_BUILD.part);
    expect(LEG_TARGET).toEqual([15, 25]);
  });

  it('a report is right only when the pass came to the finale on the islands, every kind done, the two rays, the four secrets, the three tasks in the world', () => {
    const items = [{ id: 'lazur', kind: 'chain' }, { id: 'toured', kind: 'flyover' }, { id: 'ray_clock', kind: 'part' }, { id: 'ray_island', kind: 'part' },
      ...SECRETS.map((id) => ({ id, kind: 'secret' })), { id: 'pet', kind: 'pet' }, { id: 'final', kind: 'finale' },
      { id: 'story_intro', kind: 'scene' }, { id: 'story_star', kind: 'scene' }];
    // the rays are taken inside the chains: not in the order of the items done by the pass itself
    const report = { world: SKY, size: 'mobile', online: true, items, order: ['story_intro', 'toured', 'lazur', 'pet', ...SECRETS, 'final', 'story_star'], worldTasks: Object.keys(WORLD_SKILLS), worldSkills: { ...WORLD_SKILLS }, skipped: 'late', late: [] };
    expect(passProblems(report)).toEqual([]);
    // the late steps are the part "sky-late"'s: a pass that did not leave them, or played one, is wrong
    expect(passProblems({ ...report, skipped: undefined })).toEqual(['the walkthrough did not leave its late steps to the part "sky-late" (E2E_WORLD_SKIP=late)']);
    expect(passProblems({ ...report, late: ['rounds', 'season:winter'] })).toEqual(['the walkthrough played the late steps rounds, season:winter: they are the part "sky-late"\'s']);
    expect(passProblems(null)).toHaveLength(1);
    expect(passProblems({ ...report, order: ['story_intro', 'lazur', 'toured', 'pet', ...SECRETS] })).toEqual(['no item of kind "finale" was done by the pass']);
    // Pushok (PLAY-09): a pass that never found him is wrong
    expect(passProblems({ ...report, order: report.order.filter((x) => x !== 'pet') })).toEqual(['no item of kind "pet" was done by the pass']);
    // the cut-scenes (WORLD-13): a pass that skipped them is wrong
    expect(passProblems({ ...report, order: report.order.filter((x) => !x.startsWith('story_')) })).toEqual(['no item of kind "scene" was done by the pass']);
    expect(passProblems({ ...report, items: items.filter((i) => i.id !== 'ray_island') })).toEqual(['the description has 1 part(s) of the artifact in the world, 2 expected']);
    // every secret found by the pass, and in the description
    expect(passProblems({ ...report, order: report.order.filter((x) => x !== 'cloud_shapes') })).toEqual(['the secret "cloud_shapes" was not found by the pass']);
    expect(passProblems({ ...report, items: items.filter((i) => i.id !== 'dragon_nest') })).toEqual(['the description has no secret "dragon_nest"']);
    // the bridge, the clock and the winds are played in the world, each recorded where it must be
    expect(passProblems({ ...report, worldTasks: [], worldSkills: {} })[0]).toBe('no task in the world was played by the pass: the world declares one');
    expect(passProblems({ ...report, worldSkills: { ...WORLD_SKILLS, 'mertsal 1': 'pattern' } })).toEqual(['the task in the world "mertsal 1" recorded the skill "pattern", "add" expected']);
    expect(passProblems({ ...report, world: 'sweet' })[0]).toContain('"sweet"');
  });

  it('the cloud bridge is recorded in `add`, the clock\'s last step (the hands) in `add`, the route of the winds in no skill (the customer\'s decisions of 2026-11-18)', () => {
    expect(WORLD_SKILLS).toEqual({ 'lazur 1': 'add', 'mertsal 1': 'add', 'veterok 1': null });
  });


  it('the landmark of every island is named as the scenery names it', () => {
    expect(Object.keys(LANDMARK_NAMES)).toEqual(['castle', 'observatory', 'dragon', 'mills', 'pier', 'far']);
    const src = ['landmarks.ts', 'scenery.ts', 'index.ts'].map((f) => readFileSync(new URL(`../src/worlds/sky/${f}`, import.meta.url), 'utf8')).join('\n');
    for (const names of Object.values(LANDMARK_NAMES)) for (const n of names) expect(src, n).toContain(`'${n}'`);
  });

  it('the time of the route sums its legs, a way walked twice counted twice', () => {
    const legs = [{ from: 'castle', to: 'dragon', walked: 15 }, { from: 'castle', to: 'observatory', walked: 16 }];
    expect(routeSeconds(['castle', 'dragon', 'castle', 'observatory'], legs)).toBe(46);
  });

  it('is a part of tools/worlds.mjs of the grey build: played in ci.yml, never before a publication', () => {
    expect(PARTS).toContain('sky-grey');
    expect(GREY_PARTS).toContain('sky-grey');
    expect(PUBLISH_PARTS).not.toContain('sky-grey');
  });
});

describe('--budget (the CI job "budget"): the draw of the points only', () => {
  it('leaves out the walkthrough, keeps the measures', () => {
    expect(readArgs(['--budget'])).toMatchObject({ budget: true, pass: false, measure: true });
    expect(readArgs([])).toMatchObject({ budget: false, pass: true });
  });
});

describe('the winter of the islands as the measure sees it', () => {
  it('snow on some material, its pack, nothing of the flowers and the grass shown', () => {
    expect(skyWinterProblems({ snow: 30, pack: true, shown: [] })).toEqual([]);
    expect(skyWinterProblems({ snow: 0, pack: false, shown: ['sky-grass'] })).toEqual(['no material under the snow (0)', 'no "winter-pack" in the scene', '"sky-grass" shows in the winter']);
  });
});

describe('the autumn of the islands as the measure sees it', () => {
  it('wants its pack and the flowers faded', () => {
    expect(skyAutumnProblems({ autumnPack: true, shown: ['sky-grass'] })).toEqual([]);
    expect(skyAutumnProblems({ autumnPack: false, shown: ['sky-flowers', 'sky-grass'] })).toEqual(['no "autumn-pack" in the scene', '"sky-flowers" shows in the autumn']);
    expect(readArgs(['--season', 'autumn']).season).toBe('autumn');
  });
});

describe('the spring of the islands as the measure sees it', () => {
  it('wants its pack and the pebbles hidden', () => {
    expect(skySpringProblems({ springPack: true, stones: false })).toEqual([]);
    expect(skySpringProblems({ springPack: false, stones: true })).toEqual(['no "spring-pack" in the scene', '"sky-stones" shows in the spring']);
  });
});
