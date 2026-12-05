// Runs in `npm test`. CI plays each screen size in a job of its own and then runs `tools/e2e.mjs --combine` over what
// the four walkthroughs left behind; the job "check" that runs it is the one status the protection of main requires.
// So --combine must fail whenever one size is missing, is of another commit or did not pass, when no size was played
// without the voice, and when the requested models differ from tools/models-used.json - checked here on prepared files.
// Plain .mjs on purpose: the project has no @types/node and tsconfig.json type-checks everything under src/.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { outputs, pick } from './ci-pieces.mjs';
import { ALL_PIECES, PIECES, piecesOf } from './e2e-saves.mjs';
import { sourceCommit } from './commit.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = ['mobile', 'desktop', 'desktop-tall', 'mobile-portrait'];
const models = JSON.parse(readFileSync(join(root, 'tools/models-used.json'), 'utf8'));
// The commit tools/e2e.mjs works out for these sources, the same way (in full).
const commit = sourceCommit(root);
const dirs = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

/** What four green walkthroughs leave behind, with `change` applied: { file name: content, or null to leave it out }. */
/**
 * The name of what a size leaves when it plays its whole: the size, or - held upright - the size and its one piece
 * (tools/e2e-saves.mjs piecesOf: the whole of a tab held upright is that piece).
 */
const whole = (mode) => (piecesOf(mode) === PIECES ? mode : `${mode}-${piecesOf(mode)[0]}`);
function results(change = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-combine-'));
  dirs.push(dir);
  const files = {};
  for (const mode of SIZES) {
    const mute = mode === 'desktop-tall', id = whole(mode), group = id === mode ? {} : { group: piecesOf(mode)[0] };
    files[`summary-${id}.json`] = { mode, ...group, commit, walkthrough: 'ok', note: '', passed: true, ...(mode === 'mobile' ? { failureScreens: 'ok' } : {}) };
    files[`voice-${id}.json`] = { mute, clips: 110, loud: mute ? 0 : 110 };
    // as in a real run, one size alone does not request every model: the phone gets one half, the desktop the rest
    files[`models-requested-${id}.json`] = mode === 'mobile' ? models.slice(0, 40) : mode === 'desktop' ? models.slice(30) : models.slice(0, 10);
  }
  Object.assign(files, change);
  for (const [name, content] of Object.entries(files)) if (content !== null) writeFileSync(join(dir, name), JSON.stringify(content));
  return dir;
}
function combine(dir, ...extra) { return combineWith({}, dir, ...extra); }
/** combine() with `more` in its environment (PLAN_WHOLE of the step plan of CI). */
function combineWith(more, dir, ...extra) {
  const env = { ...process.env };
  delete env.E2E_MUTE;
  delete env.E2E_NET;
  delete env.PLAN_WHOLE;
  Object.assign(env, more);
  const r = spawnSync(process.execPath, [join(root, 'tools/e2e.mjs'), '--combine', dir, ...extra], { cwd: root, encoding: 'utf8', env, timeout: 30000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
// Each start of tools/e2e.mjs is a Node process of its own, ~0.2 s on an idle machine but seconds under a full `npm test`
// (one worker per file). A test that asks several of them plays them at once, and is given the limit of one of them:
// played one after another they outgrew vitest's 5 s and the test failed now and then, though every answer was right.
const CHILD_MS = 30000;
/** tools/e2e.mjs with `args` and `env`, not waiting in between: resolves to { code, out } as combine() gives. */
function e2e(args, env) {
  return new Promise((done, fail) => {
    const p = spawn(process.execPath, [join(root, 'tools/e2e.mjs'), ...args], { cwd: root, env, timeout: CHILD_MS });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('error', fail);
    p.on('close', (code) => done({ code, out }));
  });
}
const combineEnv = () => { const env = { ...process.env }; delete env.E2E_MUTE; delete env.E2E_NET; return env; };

describe('tools/e2e.mjs E2E_NET: the network of a walkthrough chosen by hand (a trial of one piece, try.yml)', () => {
  const src = readFileSync(join(root, 'tools/e2e.mjs'), 'utf8');
  it('anything but "net" and "offline" is refused before anything is played: exit code 2', async () => {
    const values = ['wifi', '1', 'OFFLINE', 'net,offline'];
    const runs = await Promise.all(values.map((value) => e2e(['--skip-build', '--mode', 'mobile'], { ...process.env, E2E_NET: value })));
    runs.forEach((r, i) => {
      const value = values[i];
      expect({ value, code: r.code }).toEqual({ value, code: 2 });
      expect(r.out).toContain(`bad E2E_NET "${value}": expected net or offline`);
    });
  }, CHILD_MS + 5000);   // a child that hangs is killed first, and the test then names it

  it('without it the size decides, as always: only the desktop is played without the network', () => {
    expect(src).toContain("const OFFLINE_MODES = ['desktop'];");
    expect(src).toContain("const offline = (mode) => (process.env.E2E_NET ? process.env.E2E_NET === 'offline' : OFFLINE_MODES.includes(mode));");
  });

  it('the walkthrough is told, and named, by the one answer: nothing else reads the list of sizes', () => {
    expect(src).toContain("E2E_OFFLINE: offline(mode) ? '1' : '0'");
    expect(src).toContain("${offline(mode) ? ' (offline)' : ''}");
    expect(src.match(/OFFLINE_MODES/g)).toHaveLength(2);   // the list and the default of offline()
  });
});
const summary = (mode, change) => ({ [`summary-${whole(mode)}.json`]: { mode, ...(whole(mode) === mode ? {} : { group: piecesOf(mode)[0] }), commit, walkthrough: 'ok', note: '', passed: true, ...(mode === 'mobile' ? { failureScreens: 'ok' } : {}), ...change } });

describe('tools/e2e.mjs --combine: the checks over the walkthroughs CI plays in separate jobs', () => {
  it('passes when all four sizes passed on this commit, one of them without the voice, and the models add up', () => {
    const r = combine(results());
    expect(r.out).toContain('[e2e] PASSED');
    expect(r.out).toMatch(/walkthroughs +ok/);
    expect(r.out).toMatch(/silent walkthrough +ok .*desktop-tall/);
    expect(r.out).toMatch(/models used +ok/);
    expect(r.code, r.out).toBe(0);
  });

  it.each(SIZES)('fails when the walkthrough of %s left no summary (its job failed early or was not run)', (mode) => {
    const r = combine(results({ [`summary-${whole(mode)}.json`]: null }));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain(`${whole(mode) === mode ? mode : `${mode} ${piecesOf(mode)[0]}`}: no summary of its walkthrough`);
  });

  it('fails when a summary is of another commit: an old result must not stand in for this one', () => {
    const r = combine(results(summary('desktop', { commit: 'abc1234' === commit ? 'abc1235' : 'abc1234' })));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('desktop: played on commit');
  });

  it('fails when a walkthrough failed, and names it', () => {
    const r = combine(results(summary('mobile-portrait', { walkthrough: 'FAILED', note: 'tools/shot.mjs exited with code 1', passed: false })));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('mobile-portrait portrait: the walkthrough FAILED — tools/shot.mjs exited with code 1');
  });

  it('fails when the walkthrough passed but another step of that run did not (dist links, the server)', () => {
    const r = combine(results(summary('mobile', { passed: false })));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('mobile: the walkthrough passed, but another step of that run failed');
  });

  it('fails when the job of the phone size did not play the failure screens, or they failed', () => {
    const none = combine(results(summary('mobile', { failureScreens: undefined })));
    expect(none.code, none.out).toBe(1);
    expect(none.out).toContain('mobile: the failure screens were not played by its run');
    const red = combine(results(summary('mobile', { failureScreens: 'FAILED', passed: false })));
    expect(red.code, red.out).toBe(1);
  });

  it('fails when a summary is of another size', () => {
    const r = combine(results({ 'summary-desktop.json': { mode: 'mobile', commit, walkthrough: 'ok', note: '', passed: true } }));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('desktop: the summary is of "mobile"');
  });

  it('fails when no size was played without the voice', () => {
    const r = combine(results({ 'voice-desktop-tall.json': { mute: false, clips: 110, loud: 110 } }));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('none of the 4 walkthroughs was played without the voice');
  });

  it('fails when the models requested over all sizes differ from tools/models-used.json', () => {
    const r = combine(results({ 'models-requested-desktop.json': models.slice(30, -1) }));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('in the list, but not requested in any walkthrough');
    expect(r.out).toContain(models.at(-1));
  });

  it('takes no other flag', async () => {
    const runs = await Promise.all([
      e2e(['--combine', results(), '--mode', 'mobile'], combineEnv()),
      e2e(['--combine', results(), '--skip-build'], combineEnv()),
      e2e(['--combine'], process.env),
    ]);
    expect(runs.map((r) => r.code)).toEqual([2, 2, 2]);
  }, CHILD_MS + 5000);
});

// CI may play the world in pieces (npm run e2e -- --only <group>): one job per size and group, each leaving files
// named <size>-<group>. --combine --only / --jobs must then expect every one of them, and still every size played whole.
// the pieces themselves (tools/e2e-saves.mjs): the list --combine expects grows with them
/** What the 20 green walkthroughs of the pieces in four sizes leave behind, with `change` applied. */
function pieces(change = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-combine-'));
  dirs.push(dir);
  const files = {};
  for (const mode of SIZES) for (const group of piecesOf(mode)) {
    const id = `${mode}-${group}`, mute = mode === 'desktop-tall';
    files[`summary-${id}.json`] = { mode, group, commit, walkthrough: 'ok', note: '', passed: true, ...(mode === 'mobile' && group === 'shop' ? { failureScreens: 'ok' } : {}) };
    files[`voice-${id}.json`] = { mute, clips: 30, loud: mute ? 0 : 30 };
    // every piece requests a part of the models; all of them together, every model
    files[`models-requested-${id}.json`] = models.filter((_, i) => i % PIECES.length === PIECES.indexOf(group));
  }
  Object.assign(files, change);
  for (const [name, content] of Object.entries(files)) if (content !== null) writeFileSync(join(dir, name), JSON.stringify(content));
  return dir;
}
const jobList = (skip = []) => SIZES.flatMap((m) => piecesOf(m).map((p) => `${m}:${p}`)).filter((j) => !skip.includes(j)).join(',');

describe('tools/e2e.mjs --combine with groups: the world played in pieces', () => {
  it('passes when every piece of every size passed, desktop-tall in silence, and the models add up (--only)', () => {
    const r = combine(pieces(), '--only', ALL_PIECES.join(','));
    expect(r.out).toMatch(/walkthroughs +ok/);
    expect(r.out).toMatch(/silent walkthrough +ok .*desktop-tall/);
    expect(r.out).toMatch(/models used +ok/);
    expect(r.code, r.out).toBe(0);
  });

  it('passes the same with the walkthroughs listed one by one (--jobs)', () => {
    const r = combine(pieces(), '--jobs', jobList());
    expect(r.code, r.out).toBe(0);
  });

  it('fails when the walkthrough of one piece left no summary, and names it', () => {
    const r = combine(pieces({ 'summary-desktop-finale.json': null }), '--only', ALL_PIECES.join(','));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('desktop finale: no summary of its walkthrough');
  });

  it('fails when the listed walkthroughs leave out a piece of a size: the whole world must be played in each', () => {
    const r = combine(pieces(), '--jobs', jobList(['desktop-tall:shop']));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('desktop-tall: the walkthroughs listed do not play the whole world');
    // held upright the whole is its one piece: left out, it is missing too
    const upright = combine(pieces(), '--jobs', jobList(['mobile-portrait:portrait']));
    expect(upright.code, upright.out).toBe(1);
    expect(upright.out).toContain('mobile-portrait: the walkthroughs listed do not play the whole world (it, or every piece of it: portrait)');
    const some = combine(pieces(), '--only', 'world1,world2');
    expect(some.code, some.out).toBe(1);
    expect(some.out).toContain('desktop: the walkthroughs listed do not play the whole world');
  });

  // 2026-12-04: a change of one block of the scenario planned the piece finale in four sizes; all four green, and "check"
  // failed on the whole world and the failure screens it never planned. The plan says so itself (PLAN_WHOLE=false).
  it('a narrowed plan (PLAN_WHOLE=false): its walkthroughs passed - green, what needs every piece skipped by the plan, in words', () => {
    const finale = SIZES.filter((m) => piecesOf(m).includes('finale')).map((m) => `${m}:finale`).join(',');
    const r = combineWith({ PLAN_WHOLE: 'false' }, pieces(), '--jobs', finale);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/walkthroughs +ok .*the whole world of each size and the failure screens skipped by the plan/);
    expect(r.out).toMatch(/silent walkthrough +skipped .*skipped by the plan/);
    expect(r.out).toMatch(/models used +skipped .*skipped by the plan/);
  });

  it('a narrowed plan still fails on its own walkthroughs: one missing, of another commit, failed', () => {
    const finale = SIZES.filter((m) => piecesOf(m).includes('finale')).map((m) => `${m}:finale`).join(',');
    const missing = combineWith({ PLAN_WHOLE: 'false' }, pieces({ 'summary-desktop-finale.json': null }), '--jobs', finale);
    expect(missing.code, missing.out).toBe(1);
    expect(missing.out).toContain('desktop finale: no summary of its walkthrough');
    const old = combineWith({ PLAN_WHOLE: 'false' }, pieces({ 'summary-mobile-finale.json': { mode: 'mobile', group: 'finale', commit: '0'.repeat(40), walkthrough: 'ok', note: '', passed: true } }), '--jobs', finale);
    expect(old.code, old.out).toBe(1);
    expect(old.out).toContain('mobile finale: played on commit');
    const red = combineWith({ PLAN_WHOLE: 'false' }, pieces({ 'summary-mobile-finale.json': { mode: 'mobile', group: 'finale', commit, walkthrough: 'failed', note: 'x', passed: false } }), '--jobs', finale);
    expect(red.code, red.out).toBe(1);
  });

  it('the whole plan (PLAN_WHOLE=true or not said) without a size played whole still fails', () => {
    const finale = SIZES.filter((m) => piecesOf(m).includes('finale')).map((m) => `${m}:finale`).join(',');
    for (const more of [{ PLAN_WHOLE: 'true' }, {}]) {
      const r = combineWith(more, pieces(), '--jobs', finale);
      expect(r.code, JSON.stringify(more)).toBe(1);
      expect(r.out).toContain('the walkthroughs listed do not play the whole world');
      expect(r.out).toContain('no walkthrough listed plays the failure screens');
    }
  });

  it('fails when a summary is of another group', () => {
    const r = combine(pieces({ 'summary-mobile-world2.json': { mode: 'mobile', group: 'world1', commit, walkthrough: 'ok', note: '', passed: true } }), '--only', ALL_PIECES.join(','));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('mobile world2: the summary is of the group "world1"');
  });

  it('fails when the phone\'s shop did not play the failure screens, or no listed walkthrough does', () => {
    const none = combine(pieces({ 'summary-mobile-shop.json': { mode: 'mobile', group: 'shop', commit, walkthrough: 'ok', note: '', passed: true } }), '--only', ALL_PIECES.join(','));
    expect(none.code, none.out).toBe(1);
    expect(none.out).toContain('mobile shop: the failure screens were not played by its run');
    const nobody = combine(pieces(), '--jobs', `${jobList(['mobile:shop'])},mobile:tasks`);
    expect(nobody.code, nobody.out).toBe(1);
    expect(nobody.out).toContain('no walkthrough listed plays the failure screens');
  });

  it('fails when one piece of the silent size was played with the voice: the game in silence is the whole world', () => {
    const r = combine(pieces({ 'voice-desktop-tall-shop.json': { mute: false, clips: 30, loud: 30 } }), '--only', ALL_PIECES.join(','));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('none of the 4 walkthroughs was played without the voice');
  });

  it('fails when the models requested by all the pieces differ from tools/models-used.json', () => {
    const lost = models.filter((_, i) => i % PIECES.length === 0);
    const change = Object.fromEntries(SIZES.map((m) => [`models-requested-${m}-world1.json`, lost.slice(1)]));
    const r = combine(pieces(change), '--only', ALL_PIECES.join(','));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain(lost[0]);
  });

  it('refuses an unknown group, a bad list, --jobs without --combine and --jobs with --only', async () => {
    const env = combineEnv();
    const runs = await Promise.all([
      ['--combine', pieces(), '--only', 'world1,nosuch'],
      ['--combine', pieces(), '--jobs', 'mobile:nosuch'],
      ['--combine', pieces(), '--jobs', 'tablet:world1'],
      ['--combine', pieces(), '--jobs', jobList(), '--only', 'shop'],
      ['--jobs', 'mobile'],
      ['--only', 'nosuch'],
    ].map(async (args) => ({ args: args.filter((a) => !a.startsWith('/')).join(' '), code: (await e2e(args, args[0] === '--combine' ? env : process.env)).code })));
    for (const r of runs) expect(r).toEqual({ args: r.args, code: 2 });
  }, CHILD_MS + 5000);   // a child that hangs is killed first, and the test then names it
});

// ci.yml takes the list of walkthroughs from its job "plan" (tools/ci-pieces.mjs) and hands the same list to
// --combine --jobs; its walkthrough jobs switch the step "worlds" off (E2E_WORLDS=0): the probe world has its own job.
describe('tools/e2e.mjs and the plan of CI', () => {
  it('the list the plan gives when everything is played is one --combine --jobs accepts: every size whole, the failure screens in it', () => {
    const all = combine(pieces(), '--jobs', outputs(pick(null)).jobs);
    expect(all.out).toMatch(/walkthroughs +ok/);
    expect(all.code, all.out).toBe(0);
    const firstWorld = combine(pieces(), '--jobs', outputs(pick(['src/worlds/fairy/index.ts'])).jobs);
    expect(firstWorld.code, firstWorld.out).toBe(0);
  });

  it('a walkthrough of that list that left no result fails --combine', () => {
    const r = combine(pieces({ 'summary-mobile-portrait-portrait.json': null }), '--jobs', outputs(pick(null)).jobs);
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain('mobile-portrait portrait: no summary of its walkthrough');
  });

  it('E2E_WORLDS takes 0 or 1; anything else is refused at once, not read as "off"', async () => {
    const run = (value) => {
      const env = { ...process.env, E2E_WORLDS: value };
      delete env.E2E_MUTE;
      return e2e(['--combine', pieces(), '--jobs', jobList()], env);
    };
    const bad = ['off', 'false', '2', '00'], good = ['0', '1', ''];
    const [badRuns, goodRuns] = await Promise.all([Promise.all(bad.map(run)), Promise.all(good.map(run))]);
    bad.forEach((value, i) => {
      expect(badRuns[i].code, badRuns[i].out).toBe(2);
      expect(badRuns[i].out).toContain(`[e2e] bad E2E_WORLDS "${value}": expected 0 or 1`);
    });
    good.forEach((value, i) => expect(goodRuns[i].code, `${value}: ${goodRuns[i].out}`).toBe(0));
  }, CHILD_MS + 5000);   // a child that hangs is killed first, and the test then names it

  // The step itself cannot be played in a unit test (it needs a build and Chrome), so its switch is pinned as text:
  // E2E_WORLDS=0 switches it off whatever the flags ask for, and then the summary names the step as skipped with the
  // reason. Which parts a run asks for by itself (--only, --changed, --worlds): tools/local-plan.test.mjs.
  it('the step "worlds" is switched off with E2E_WORLDS=0, and is then listed as skipped', () => {
    const src = readFileSync(join(root, 'tools/e2e.mjs'), 'utf8');
    expect(src).toContain("\nconst switchedOff = process.env.E2E_WORLDS === '0' ? { worlds: 'E2E_WORLDS=0: the probe world is played elsewhere (in CI: by the job \"worlds\")' } : {};\n");
    expect(src).toContain("async function step(name, fn) {\n"
      + "  // A step switched off for this run is not played: it is listed as skipped, with the reason.\n"
      + "  if (Object.hasOwn(switchedOff, name)) { skip(name, switchedOff[name]); console.log(`\\n[e2e] ${name}: skipped — ${switchedOff[name]}`); return true; }\n");
    expect(src).toContain("      else await step('worlds', worlds);\n");
    expect(src.split('switchedOff')).toHaveLength(5);   // defined once, read in step() only
  });

  // Played in one run, the parts shared one limit (25 min) while CI gives each a job of 30 (ci.yml, pages.yml): the
  // walkthroughs of the worlds alone take up to 20 minutes each, so the step could never pass on this machine.
  it('the step "worlds" plays each part of tools/worlds.mjs alone, with the limit of its CI job, and fails once naming the failed ones', () => {
    const src = readFileSync(join(root, 'tools/e2e.mjs'), 'utf8');
    expect(src).toContain("import { PART_TIMEOUT_MS, PARTS } from './worlds.mjs';\n");
    const fn = src.slice(src.indexOf('async function worlds() {'), src.indexOf('\n}\n', src.indexOf('async function worlds() {')));
    expect(fn).toContain('  const parts = worldsParts ?? PARTS, took = new Map(), bad = [];\n');
    expect(fn).toContain('  } else for (const part of parts) await playPart(part);\n');
    expect(fn).toContain("await run(process.execPath, [join(root, 'tools/worlds.mjs'), join(root, 'dist'), '--only', part], PART_TIMEOUT_MS, env, log);");
    expect(fn).toContain('if (bad.length) throw new Error(');
    // tools/worlds.mjs is started from this one place, never as one run of every part
    expect(src.split("join(root, 'tools/worlds.mjs')")).toHaveLength(2);
    expect(src).not.toContain('1500000');
  });
});
