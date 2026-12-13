// Which jobs a run of ci.yml plays, chosen by the files that changed (ARCH-16), and whether "check" may pass:
//   node tools/ci-pieces.mjs plan            the job "plan" of ci.yml: asks git for the changed files (the event comes
//                                            in CI_EVENT, CI_REF, CI_PR_BASE), prints the plan and writes it to
//                                            $GITHUB_OUTPUT: matrix, jobs, walk, worlds, report
//   node tools/ci-pieces.mjs pick <file>...  the same plan for the files given, printed only (to try a set of files)
//   node tools/ci-pieces.mjs check           the job "check" of ci.yml: compares the result of every job (PLAN_RESULT,
//                                            BUILD_RESULT, WALK_RESULT, WORLDS_RESULT) with what the plan expected
//                                            (PLAN_WALK, PLAN_WORLDS) and prints what was skipped and why (PLAN_REPORT)
// The rule (tools/world-pieces.mjs lists the worlds, their folders and their jobs):
//   only documents changed (docs/**, *.md, .claude/**)  -> no walkthrough, no probe world: unit tests and build only
//   files of a world (and maybe documents)              -> the jobs of that world; of several worlds - of each of them
//   any other file - a shared one                       -> everything
//   the changed files are not known, or there are none  -> everything
//   a push to dev, whatever it changed                  -> everything, unless this very commit was already played
//                                                          green on its branch (`rests` below): then nothing again
// The plan is for the branches the work is brought on. On dev a commit is not played a second time: the gate into dev
// is a green run of the branch on this very commit, and the push that merges it would only repeat that run. A push to
// dev rests on such a run when it finds one - a completed, successful run of ci.yml started by a push, on this commit,
// that is not this run, not a trial (try/**) and not one started by hand - AND either
//   (a) that run played everything (every walkthrough and every part of the probe world succeeded, none skipped), or
//   (b) that run played less, by its plan, and the head dev had before this push (`before`) has a completed,
//       successful run of ci.yml on dev: the plan of a branch counts its files from dev, so "green by the plan" on top
//       of a green head is as good as everything - and on top of a red or unknown head it is not.
// In every other case - no such run, a red, cancelled or running one, a question to GitHub that failed - everything is
// played. So a green "check" on a commit of dev still means: all of it was played green on this tree, here or in the
// run named in the log of "check" (by induction over the heads of dev).
// Whenever in doubt, everything is played: "check" is the gate into dev and the status the protection of main asks for.
// pages.yml does not use this file: before a publication everything is played, always.
//   node tools/ci-pieces.mjs results <from> <to>     the job "check": of the results the walkthroughs left, the ones of the
//                                            last attempt of each (`lastAttempts` below), laid out for --combine
//   node tools/ci-pieces.mjs try <branch> <commit>   the job "plan" of try.yml: reads what to try from the name of the
//                                            branch (`tryPlan` below) and writes it to $GITHUB_OUTPUT
// Exit code: 0 - done (check: every job ended as planned); 1 - check failed; 2 - bad arguments.
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, cpSync, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_PIECES, GROUPS, PIECES, UPRIGHT, UPRIGHT_PIECES, piecesOf } from './e2e-saves.mjs';
import { changedBlocks } from './shot-blocks.mjs';
import { SIZES, WORLDS } from './world-pieces.mjs';
import { PART_TIMEOUT_MS, PARTS } from './worlds.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The branch the work is merged into: the other branches are compared with it; a push to it plays everything or rests on a run of its commit (`rests`). */
export const GATE = 'dev';
/** A file that belongs to no world and is no document. */
export const SHARED = 'shared';
/** A file that cannot change the game or its checks: nothing is played for it. */
export const DOCS = 'docs';
/** A file of the unit tests (*.test.ts, *.test.mjs, *.test.js): neither the game nor a walkthrough loads one, the unit tests play it. */
export const TESTS = 'tests';
/** The walkthrough itself: a change inside its blocks plays the pieces that hold them (tools/shot-blocks.mjs), any other everything. */
export const SCENARIO = 'scenario';
/** The file of the walkthrough. */
export const SCENARIO_FILE = 'tools/shot.mjs';
/** How many changed files the report lists by name; the rest are counted. */
export const MAX_LISTED = 40;

/** Whose file `path` is: DOCS, the id of one of `worlds`, or SHARED. A document inside a world's folder is a document. */
export function ownerOf(path, worlds = WORLDS) {
  if (path.startsWith('docs/') || path.startsWith('.claude/') || path.endsWith('.md')) return DOCS;
  if (/\.test\.(?:ts|mjs|js)$/.test(path)) return TESTS;
  if (path === SCENARIO_FILE) return SCENARIO;
  for (const [id, w] of Object.entries(worlds)) if (w.files.some((dir) => path.startsWith(dir))) return id;
  return SHARED;
}

/**
 * The plan of a run for the changed `files` (paths from the root of the repository; null or not a list: not known).
 * Returns { all, play, walk, worlds, reason, files }: `play` - the ids of the worlds to play, `walk` - their
 * walkthrough jobs ({ size, group }), `worlds` - whether the job "worlds" (the probe world) is played, `all` - true
 * when everything is played, `files` - each changed file with its owner.
 */
export function pick(files, worlds = WORLDS, scenario = null) {
  const ids = Object.keys(worlds);
  const plan = (play, reason, list = []) => {
    const walk = [];
    for (const id of play) for (const j of worlds[id].walk) if (!walk.some((x) => x.size === j.size && x.group === j.group)) walk.push({ size: j.size, group: j.group });
    return { all: play.length === ids.length, play, walk: longestFirst(walk), worlds: play.some((id) => worlds[id].worlds), reason, files: list };
  };
  if (!Array.isArray(files) || files.some((f) => typeof f !== 'string' || !f)) return plan(ids, 'the changed files are not known: everything is played');
  const list = files.map((path) => ({ path, owner: ownerOf(path, worlds) }));
  if (!list.length) return plan(ids, 'no changed file was found, there is nothing to choose by: everything is played');
  if (list.some((f) => f.owner === SHARED)) return plan(ids, 'shared files changed: everything is played', list);
  const play = ids.filter((id) => list.some((f) => f.owner === id));
  const also = [list.some((f) => f.owner === DOCS) && 'documents', list.some((f) => f.owner === TESTS) && 'unit tests'].filter(Boolean);
  const and = also.length ? ` (and ${also.join(' and ')})` : '';
  if (list.some((f) => f.owner === SCENARIO)) {
    // the walkthrough changed: only inside its blocks - the pieces of the first world that hold them, in every size
    // (the checks over all sizes need each), and the probe world when a block may run with a world of the registry
    if (!scenario || !Array.isArray(scenario.names)) return plan(ids, `${SCENARIO_FILE} changed - ${scenario?.why ?? 'its changed lines are not known'}: everything is played`, list);
    const pieces = ALL_PIECES.filter((p) => GROUPS[p].blocks.some((b) => scenario.names.includes(b)));
    if (!pieces.length) return plan(ids, `${SCENARIO_FILE} changed ${scenario.why}, which no piece plays: everything is played`, list);
    const base = plan(play, '', list);
    const walk = [...base.walk];
    for (const j of worlds.fairy.walk) if (pieces.includes(j.group) && !walk.some((x) => x.size === j.size && x.group === j.group)) walk.push({ size: j.size, group: j.group });
    const probe = base.worlds || !!scenario.world;
    return { all: false, play: [...new Set([...play, 'fairy'])], walk: longestFirst(walk), worlds: probe, files: list,
      reason: `${SCENARIO_FILE} changed ${scenario.why}${play.length ? ` and files of ${play.join(', ')}` : ''}${and}: the pieces ${pieces.join(', ')} in every size${probe ? ' and the probe world' : ''}` };
  }
  if (!play.length) {
    if (!list.some((f) => f.owner === TESTS)) return plan([], 'only documents changed (docs/**, *.md, .claude/**): unit tests and build only', list);
    return plan([], `only unit tests${list.some((f) => f.owner === DOCS) ? ' and documents' : ''} changed (*.test.ts, *.test.mjs, *.test.js; neither the game nor a walkthrough loads them): unit tests and build only`, list);
  }
  return plan(play, `only files of ${play.length > 1 ? 'the worlds' : 'the world'} ${play.join(', ')} changed${and}: only ${play.length > 1 ? 'their' : 'its'} jobs are played`, list);
}

const COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const lastLine = (text) => String(text).trim().split('\n').pop().trim();
/**
 * The files changed by what this run checks: { files, why }. `files` is null whenever they are not to be chosen by -
 * a push to dev, a run started by hand - or cannot be told - the commit to compare with is not in the clone, git
 * failed - and then everything is played. `git(args)` runs git in the repository and returns its output, or throws.
 *   push to dev        not compared with anything (git is not asked): played whole, unless `rests` finds its run
 *   push elsewhere     the common ancestor with origin/dev .. HEAD: the whole branch, not only its last push
 *   pull request       its base (`prBase`) .. HEAD
 * A renamed file counts under both names, a deleted one under its own (--no-renames).
 */
export function changedFiles({ event = '', ref = '', prBase = '' }, git) {
  const unknown = (why) => ({ files: null, why });
  try {
    let base, from;
    if (event === 'push' && ref === `refs/heads/${GATE}`) return unknown(`a push to ${GATE}: the branch the work is merged into is played whole`);
    if (event === 'push') {
      base = git(['merge-base', `origin/${GATE}`, 'HEAD']).trim(); from = `the common ancestor with origin/${GATE}`;
      if (!COMMIT.test(base)) return unknown(`no common ancestor with origin/${GATE}`);
    } else if (event === 'pull_request') {
      if (!COMMIT.test(prBase)) return unknown('a pull request without the commit of its base');
      base = prBase; from = 'the base of the pull request';
    } else return unknown(event === 'workflow_dispatch' ? 'the run was started by hand' : `the event "${event}" has no commit to compare with`);
    git(['cat-file', '-e', `${base}^{commit}`]);   // not in the clone (a rewritten branch): throws
    const files = git(['diff', '--name-only', '--no-renames', '-z', base, 'HEAD']).split('\0').filter(Boolean);
    return { files, why: `${from}, ${base.slice(0, 7)}..HEAD`, base };
  } catch (e) {
    return unknown(`git failed (${lastLine(e?.message ?? e)})`);
  }
}

// A file name is printed into the log and into an output of the job: no control characters, no endless names, and no
// "::" - a line of the log that starts with it (spaces before it do not count) is a command to the runner, and a file
// named like one must not give it.
const shown = (path) => path.replace(/[\u0000-\u001f\u007f]/g, '?').replace(/::/g, ': :').slice(0, 200);
/**
 * The plan in words, for the log of "plan" and of "check": the reason, what was compared, the jobs, the files.
 * `changed` - what changedFiles() returned: with `files` null its `why` says why the files are not known.
 */
export function report(plan, changed = {}) {
  const lines = [`reason: ${plan.reason}`];
  if (changed.why) lines.push(changed.files ? `compared with: ${changed.why}` : `the changed files are not known: ${changed.why}`);
  lines.push(plan.walk.length ? `walkthroughs: planned, ${plan.walk.length} jobs (${plan.walk.map((j) => `${j.size} ${j.group}`).join(', ')})` : 'walkthroughs: skipped by the plan');
  lines.push(plan.worlds ? 'probe world (the job "worlds"): planned' : 'probe world (the job "worlds"): skipped by the plan');
  const n = plan.files.length;
  if (n) {
    lines.push(`changed files (${n}):`);
    for (const f of plan.files.slice(0, MAX_LISTED)) lines.push(`  ${shown(f.path)} [${f.owner === DOCS ? 'document' : f.owner === SHARED ? 'shared' : f.owner === TESTS ? 'unit test' : f.owner === SCENARIO ? 'walkthrough' : `world ${f.owner}`}]`);
    if (n > MAX_LISTED) lines.push(`  ... and ${n - MAX_LISTED} more (${n} in all)`);
  } else lines.push('changed files: none to list');
  return lines;
}

/** What the job "plan" hands to the other jobs: the matrix of the walkthroughs, their list for --combine --jobs, the two switches. */
export function outputs(plan, changed = {}, worlds = WORLDS) {
  // every walkthrough of the whole run is planned (every size, every piece): the checks over all sizes then ask for the
  // whole world in each size, the failure screens, the silence and the models; a narrowed plan (a block of the scenario,
  // the files of one world) has them skipped by the plan and said so (tools/e2e.mjs --combine, PLAN_WHOLE)
  const all = Object.values(worlds).flatMap((w) => w.walk);
  const whole = plan.walk.length > 0 && all.every((j) => plan.walk.some((x) => x.size === j.size && x.group === j.group));
  return {
    walk: plan.walk.length ? 'true' : 'false',
    whole: whole ? 'true' : 'false',
    worlds: plan.worlds ? 'true' : 'false',
    jobs: plan.walk.map((j) => `${j.size}:${j.group}`).join(','),
    matrix: JSON.stringify({ include: plan.walk }),
    report: report(plan, changed).join('\n'),
  };
}

/**
 * May "check" pass? `results` - the result of each job as GitHub reports it (success, failure, cancelled, skipped);
 * `expected` - what the plan asked for: walk and worlds, each 'true' or 'false'.
 * The plan and the build must have succeeded; a planned job must have succeeded; a job that was not planned must have
 * been skipped; anything else - a failed plan with no answer, a planned job skipped because another one failed - fails.
 * Returns { ok, lines, bad, combine }: `combine` - whether the checks over all sizes (--combine) have something to read.
 */
export function verdict({ plan = '', build = '', walk = '', worlds = '' } = {}, expected = {}) {
  const lines = [], bad = [];
  const must = (name, result) => {
    lines.push(`${name}: ${result || 'no result'}`);
    if (result !== 'success') bad.push(`${name}: ${result || 'no result'}, not success`);
  };
  const planned = (name, flag, result) => {
    if (flag === 'true') {
      lines.push(`${name}: ${result || 'no result'} (planned)`);
      if (result !== 'success') bad.push(`${name}: planned, but ended as ${result || 'no result'}, not success`);
    } else if (flag === 'false') {
      lines.push(`${name}: ${result || 'no result'} - SKIPPED BY THE PLAN`);
      if (result !== 'skipped') bad.push(`${name}: not planned, but ended as ${result || 'no result'}, not skipped`);
    } else {
      lines.push(`${name}: ${result || 'no result'} (the plan gave no answer)`);
      bad.push(`${name}: the plan does not say whether to play it ("${flag ?? ''}")`);
    }
  };
  must('plan', plan);
  must('unit tests and build', build);
  planned('walkthroughs', expected.walk, walk);
  planned('probe world', expected.worlds, worlds);
  return { ok: !bad.length, lines, bad, combine: expected.walk === 'true' };
}

// ---- how long the jobs take: the longest start first, and the probe world fits the runners left ----
// The account runs at most 40 jobs at once (seen 2026-12-01: 40 at a time in one run, the rest waiting). A run alone
// takes as long as its longest job, plus what waits for a runner: with 32 walkthroughs and the 14 parts of the probe
// world a job each (46), six waited, and a long one among them became the end of the run (46765193304: 31.5 min, not
// 25). So the walkthroughs start the longest first - when something waits, it is a short one - and the 14 parts are
// played in 8 jobs (32 + 8 = 40): each part alone in a process of its own, one after another, each its own line.
// Since Pip's piece was split in two (pip, pip2; 2026-12-03) there are 36 walkthroughs (36 + 8 = 44): the four shortest
// wait for the first ones to end (≈8-10 min) and end before the longest one (≈20 min). Since 2026-12-04 the episodes of
// the worlds are a job of their own (36 + 9 = 45): played in two passes they outgrew the job of sky-grey, and no job may
// be longer than the longest walkthrough. The same day they became two (36 + 10 = 46): the Sweet Land's passes, and the
// other worlds' - one part of all came to the 30 min of a job of pages.yml on the slowest runner (SLOWEST_RUNNER).
// Since 2026-12-05 the episodes of the fairies are a piece of their own (logic, fairy-ep): 40 walkthroughs (40 + 10 = 50),
// the ten shortest wait and still end before the longest job. The same day tasks2 became two (tasks2, tasks3): 44
// walkthroughs (44 + 10 = 54), the fourteen shortest wait; and a phone held upright came to one piece of its own (the
// customer: «Один кусок»): 34 walkthroughs (34 + 10 = 44), the four shortest wait. The same day the worst task of each
// kind became a piece (worst) in the three sizes lying: 37 walkthroughs (37 + 10 = 47), the seven shortest wait; and
// finale became two (finale, parents-code), the explorer's key going from shop to tasks2: 40 walkthroughs (40 + 10 = 50),
// the ten shortest wait - the run's end at the longest job's 19.7 min (the minutes of all the pieces measured anew).
// Since 2026-12-06 the screens grown full are a piece of their own (grown, PLAY-67): 43 walkthroughs (43 + 10 = 53);
// the same day «Моя галявина» too (glade, PLAY-64): 46 walkthroughs (46 + 10 = 56); and collect became two (collect,
// wide: its longest of five gates 1230 s of 1800): 49 walkthroughs (49 + 10 = 59).
// Since 2026-12-08 the episodes of the fairies are two pieces (fairy-ep, fairy-ep2: the gate's desktop-tall job of
// 1213-1772 s on five runs): 52 walkthroughs.
// Since 2026-12-08 the gate plays no desktop-tall (the customer: «3 - высокий убираем»; the silent walkthrough is desktop's
// now): two sizes lying, 17 pieces each, and portrait - 35 walkthroughs (35 + 12 jobs of the probe world = 47). The rows
// of desktop-tall are gone from the minutes below; their comments keep the measures other rows were taken from.
// The same day world2, tasks2 and pip became two each (world2b, tasks2b, pip-board; desktop 1169-1389 s of 1800):
// 41 walkthroughs (41 + 11 = 52). On 2026-12-09 glade became two (glade, glade-gifts; mobile 983-1013 s of 1800 before the
// garden grew the block build): 43 walkthroughs (43 + 11 = 54). On 2026-12-10 the problem of the day left worst for a
// piece of its own (day-problem; desktop worst 1291 s of 1800): 45 walkthroughs (45 + 11 = 56). On 2026-12-11 the seasons
// came as a piece of their own, as the pack of the logic tasks did (seasons, WORLD-31): 47 walkthroughs (47 + 11 = 58).
// On 2026-12-12 the prologue «Ліра» the same way (prologue, a pack): 49 walkthroughs (49 + 11 = 60).
/** How many jobs the account runs at once (seen 2026-12-01); the walkthroughs and the jobs of the probe world fit them. */
export const RUNNERS = 40;
/** Where the minutes below come from. */
export const MEASURED = '2026-12-05, the green runs 47491682961 (pages.yml), 47518095965, 47521448104 and 47524145857 (ci.yml): the mean minutes of a job, its setup with it';
/**
 * The minutes of a walkthrough job ("<size> <group>"); a piece not here is put first (unknown is taken as long). One
 * measure for every row (the lead, 2026-12-05: two measures are not mixed): the time of the job in the runs of MEASURED,
 * where the piece was played as it is now; else what each row says.
 */
export const WALK_MINUTES = {
  'desktop world1': 18,
  'desktop logic': 14.3, 'mobile pip2': 11.9, 'mobile world1': 11.5,
  'desktop tasks3': 11.4, 'mobile logic': 10.8,
  'mobile tasks3': 8.5, 'desktop pip2': 8.4, 'mobile-portrait portrait': 4,
  // the explorer's key (block doze) from shop to tasks2 and finale split in two (finale, parents-code; 2026-12-05): the
  // jobs of MEASURED (their mean: shop desktop 16.35 min, desktop-tall 19.42, mobile 16.43; finale 18.66, 18.17, 15.73;
  // tasks2 12.3, 11.8, 8.5), the mean time of the blocks that left them taken off or put on (doze: 4.84, 5.77, 3.25 min;
  // the parents' section, the code, the page left and "start again": 8.18, 7.61, 6.13)
  // the heroine out of shop into a piece of her own (2026-12-13; in shop her block took 882 s of desktop's 1714 on the
  // gate 49023791326 and 1481 s on the slow runner of 49032256063): the first gate of the two, the green run 49038910513
  // (f4c68925), a job from its start to its end; desktop's heroine without her sheets' pictures
  'desktop shop': 12.2, 'mobile shop': 18.7,
  'desktop heroine': 7.9, 'mobile heroine': 12.7,
  'desktop finale': 10.5, 'mobile finale': 9.6,
  // parents-code, no job of its own yet: its blocks, a start of ~30 s and the setup of finale's job in those runs (the job
  // less its walkthrough: 0.38, 0.53, 0.51 min)
  'desktop parents-code': 9.1, 'mobile parents-code': 7.1,
  // the piece worst (2026-12-05), not in the runs of MEASURED: its trial x3 on the runner (try 47523831046, 47523835047,
  // 47523838293; 0 problems), the longest job of each size - mobile 238-242 s, desktop 295-475, desktop-tall 397-496
  // the problem of the day out of it (2026-12-10, day-problem): the gate 48620257569, the job of worst from its start to
  // its end - desktop 21.9 min (the walkthrough 1291 s: worst 587, riddle-day 403, riddles 241), mobile 10.3 min - shared
  // by the seconds of the blocks, a start (~50 s) and the job's setup (~1 min) each; mobile by the same shares
  'desktop worst': 15.6, 'desktop day-problem': 8.6, 'mobile worst': 7.8, 'mobile day-problem': 4.7,
  // the piece grown (2026-12-06): its first gate, the green run 47641576445 (ci.yml), a job from its start to its end -
  // mobile 3:47, desktop 3:58 (offline: no talking book, 20 pictures), desktop-tall 6:05 (its trial x2, 47639534535: the
  // walkthrough 303-309 s, the block 265-269 s); the first estimates were 8, 7.5 and 8.5
  'desktop grown': 4, 'mobile grown': 3.8,
  // the piece seasons (WORLD-31, 2026-12-11): its trial x3 on the runner (try 48802600184 mobile with network, 48802607942
  // desktop without; 6 of 6 green), a job from its start to its end - mobile 3:02-3:09 (the walkthrough 149-165 s),
  // desktop 3:42-4:41 (191-253 s); the mean of each
  'desktop seasons': 4.2, 'mobile seasons': 3.1,
  // the piece prologue (2026-12-12): its trial x3 on the runner with network (try 48976240143, 48976243587; 6 of 6 green) -
  // the jobs mobile 6.5, 8.55, 7.35 min (the walk 351-483 s), desktop 9.0, 10.77, 10.57 min (the walk up to 498 s); the mean of each
  'desktop prologue': 10.1, 'mobile prologue': 7.5,
  // the piece glade (2026-12-06): its trial x2 on the runner (try 47646531496, 47646531575; 4 of 4 green) - desktop-tall
  // 126 and 103 s (the block build 95 and 77), mobile 155 and 101 s (114 and 73), the longest piece and a minute to set
  // up a job; desktop (offline) not measured, taken as desktop-tall
  // split in two on 2026-12-09 (glade = build, glade-gifts = gifts): the gates 48252892412 and 48258253301, a job from
  // its start to its end - mobile glade 557 and 983 s (build 395 and 721, gifts 137 and 230), desktop 422 and 428 s (build
  // skipped offline, gifts 371-372, a start of 51-56 s); the block's mean, a start and the job's setup (~1 min) each, and
  // ~3 min more on build for the garden of 2026-12-09
  // the block domino (2026-12-13) went to glade-gifts: in glade it ran out the slow runner's 1800 s (gate 49124184226, build
  // 1062 s, domino begun at 1716 s); locally 14 s of 175 of glade - the runner's ×10 of that piece, some 2.5 min more
  'mobile glade': 13.5, 'mobile glade-gifts': 7.1, 'desktop glade': 2, 'desktop glade-gifts': 8.1,
  // collect split in two (collect, wide; 2026-12-06), no job of its own yet: the six green gates of collect 47679510234-
  // 47691814061 (its jobs 13.3-18.3 min, the walkthrough 615-1230 s), the mean of each piece's blocks there, its start
  // before the first block and the job's setup beside the walkthrough (desktop-tall: 11.2 and 8 min)
  'desktop collect': 11.2, 'mobile collect': 7,
  'desktop wide': 8.3, 'mobile wide': 7.2,
  // fairy-ep split in two (2026-12-08; the lead's measure of the fast runner 48022090876, desktop-tall: drawing 205 s,
  // niche 39, butterfly5 199, firefly 53 - 496 s; fox-cache 172, crown 401, early-bed 64 - 637 s): the piece's minutes of
  // MEASURED (desktop-tall 11.9, desktop 8.7, mobile 6.7) shared by these sums, a start and the job's setup (~1 min) each
  // fairy-ep plays the round door too (castle-door, 2026-12-13): 12 s beside the 96 s of its four blocks on the Mac
  'desktop fairy-ep': 5.1, 'desktop fairy-ep2': 5.3,
  'mobile fairy-ep': 4.1, 'mobile fairy-ep2': 4.2,
  // world2, tasks2 and pip split in two each (2026-12-08; desktop, offline and silent, came to 1377-1389, 1200-1330 and
  // 1169-1244 s of 1800): the minutes of the piece before (desktop world2 17.7, tasks2 17.2, pip 14.5; mobile 12.1, 11.8,
  // 10.2) shared by the seconds of its blocks in the gate 48144754275 (desktop: world2's chains and the rest 505 s,
  // tuning + stand + secrets 387; tasks2's puzzle, diff, helpers 713, the key 436; pip's block pip 882, signpost and board
  // 308), a start (~50 s) and the job's setup (~1 min) each; mobile by the same shares
  'desktop world2': 10.6, 'desktop world2b': 8.9, 'mobile world2': 7.2, 'mobile world2b': 6.1,
  'desktop tasks2': 11.3, 'desktop tasks2b': 7.5, 'mobile tasks2': 7.7, 'mobile tasks2b': 5.1,
  'desktop pip': 11.3, 'desktop pip-board': 5.4, 'mobile pip': 8, 'mobile pip-board': 3.9,
};
/**
 * How many times as long as on a fast runner a job takes on the slowest one seen (2026-12-03, CLAUDE.md: up to ×1.65):
 * a job of the probe world must end within its `timeout-minutes` there too (tools/ci-pieces.test.mjs).
 */
export const SLOWEST_RUNNER = 1.65;
/**
 * The share of its limit a job of the probe world (its timeout-minutes in ci.yml and pages.yml) and a part in it
 * (PART_TIMEOUT_MS) may take at most on the slowest runner (the lead, 2026-12-04): the setup besides, and the runners
 * differ. A job or a part that does not fit is to be split, not its limit raised.
 */
export const WORLDS_SHARE = 0.8;
/** Where the minutes of the parts come from. */
export const PART_MEASURED = '2026-12-04, the green runs 47340624183 and 47344074978 of ci.yml: the mean minutes of a part in its job\'s log (from «[worlds] parts:» to its end), its job\'s setup (0.3 min) with it';
/** The minutes of a part of the probe world played alone (tools/worlds.mjs --only <part>), its setup with it (PART_MEASURED). */
export const PART_MINUTES = {
  // forest: with the step of the time of day (tools/world-pass.mjs hoursOfDay, 2026-12-08) - the mean of its probe
  // 47978559146 on ff049b42: 14.7 and 20.5 min (the second a slow runner)
  // sky: split in two (2026-12-12, the part came to 25.3 min in the gate 48976184404 on a runner of 222 ms a frame, 74 %
  // of its 35): of those 25.3 the steps now in "sky-late" took 6.1 (the easel, the potion, the ask, the wings 1.6, the
  // letter 0.6, the time of day, the place to sit and the rounds 3.6, a start 0.3) - the 14.7 of 2026-12-04 shared by
  // the same parts, a start of "sky-late" (1 min) besides; its seasons are added by their own measure. "sky-late" as
  // played in the gates 49001543001 and 49004554473 of 2026-12-12: 7.2 and 7.5 min, the winter feeder some 0.3 more
  // sky-grey: its late steps left to "sky-late" (2026-12-13; in the gate 49043288046 killed at 35.1 min, 9.1 of them those
  // steps, 26 %): the 16.3 of 2026-12-04 less that share, until its own runs give its minutes
  // sea and budget: a job each since 2026-12-13 (together 35 min in the gate of f3fa285e - 19 and 15.5 -, 41 min in
  // that of a3c00d17 - 20.8 and 19.5 -, then the job cut at its 45 in the gate 49138750025, the sea at 22.8): the
  // budget is the mean of the two - it measures every world in every season it has. The sea's 13.4 is old: by 19-22.8
  // it is over the longest walkthrough's minutes, which are old as well
  forest: 17.6, sweet: 14.8, 'sweet-grey': 16.9, 'sky-grey': 12.1, sky: 11.2, 'sky-late': 7.7, sea: 13.4, hub: 7.8, 'hub-forest': 6.3,
  travel: 5.3, 'hub-grey': 4.8, walk: 5.9, budget: 17.5, transition: 2.5, cache: 0.7,
  // the episodes of the worlds (tools/worlds.mjs EPISODES_PASSES), the sum of their passes: the Sweet Land's two
  // (265 + 250 s and 303 + 290 s); the sea's (224 s, 266 s) and the forest's (338 s, one run); the sky's (PLAY-62: 87 s,
  // 70 s, 88 s in the probe 47374891403 - 1.5 min more). The Sweet Land's three with Pastila's figurine (PLAY-62) on the
  // fast runner of the probe 47389019735: 308 + 288 + 156 s
  // 2026-12-08: "episodes" the sea's two and the owlet's (the gate 47916720318: 202 + 143 + 211 s), "episodes-2" the
  // forest's sprouts and the sky's two (the probe 47930394254: 279 s; the gate: 328 s for the sky's three, a start more)
  // 2026-12-11: "episodes" with Pantsyr's school (a pass of its own, some 3 min on a fast runner estimated before its first run)
  'sweet-episodes': 12.8, episodes: 12.5, 'episodes-2': 11,
  // the final chapter at the Tree (WORLD-06, tools/tree-final.mjs): the Sky Islands' finale and the chapter twice, its
  // walks at once on a slow runner (`quick`), its lines said whole - 196-204 s a job in its trial on the runner (3 of 3,
  // try/probe/tree-final/x3 on 43d2c19c, 2026-12-05)
  'tree-final': 3.4,
  // «Моя галявина» (WORLD-29, tools/glade-pass.mjs): the hub there and back by the network, the same from the cache, the
  // wicket shut - three short entries of the hub and two of the glade; an estimate by tree-final's entries, set by its trial
  glade: 3,
  // «Заповідник» of the grey build (world 6, tools/reserve-grey.mjs): five chains as the Sky Islands' grey build, on
  // shorter ways (40 s on foot round its route): an estimate by sky-grey's until its first runs give its own (2026-12-11)
  'reserve-grey': 16.3,
  // the seasons of the Sweet Land (WORLD-31, the winter and the spring): an estimate until its trial on the runner
  'sweet-seasons': 8,
  // the seasons of the sea (2026-12-13): an estimate by the Sweet Land's until its first runs on the runner
  'sea-seasons': 8,
  // the seasons of the forest: their 460 s in its walkthrough on the runner (CI 49096272775) and the start
  'forest-seasons': 9,
};
/** Where the seconds of the walkthroughs of whole worlds come from. */
export const PASS_MEASURED = '2026-12-06, the last 20 green walkthroughs of each part in ci.yml (2026-12-04 18:33Z - 2026-12-05 18:59Z, 20 runs for each): a walkthrough from «served … for <the world>» to its line of the end; a part\'s start (from «[worlds] parts:» to «served») at most 5.6 s';
/**
 * s: the shortest walkthrough of a whole world seen, by its part (PASS_MEASURED) - the fast runner's. On the slowest
 * runner (SLOWEST_RUNNER times it) it ends within WORLDS_SHARE of its limit (each walkthrough's PASS_TIMEOUT_MS;
 * tools/ci-pieces.test.mjs). Not the longest seen: that one already ran on a slow runner, and SLOWEST_RUNNER times it
 * counted the slow runner twice (2026-12-06: by the longest seen in 12-02 - 12-05 every part was over its 80 %, the sea at
 * 104 %, while none came near 65 % of its limit in CI). Until 2026-12-06 the longer of two runs of 2026-12-04:
 * forest 1003, sea 802, sweet 941, sky 894, sweet-grey 1050, sky-grey 1006.
 */
// reserve-grey: sky-grey's numbers until its own runs give its (an estimate of 2026-12-11)
export const PASS_SECONDS = { forest: 759, sea: 773, sweet: 777, sky: 774, 'sweet-grey': 783, 'sky-grey': 802, 'reserve-grey': 802 };
/**
 * s: the longest walkthrough of a whole world seen, by its part (PASS_MEASURED), on whatever runner it was: within
 * SLOWEST_RUNNER times the shortest (PASS_SECONDS), or the slowest runner is slower than SLOWEST_RUNNER says.
 */
export const PASS_LONGEST_SECONDS = { forest: 1037, sea: 1021, sweet: 1062, sky: 1088, 'sweet-grey': 1047, 'sky-grey': 1014, 'reserve-grey': 1014 };
/** s: the most a part took from its start to its walkthrough (PASS_MEASURED): the limit of the walkthrough and this, within the part's. */
export const PASS_START_S = 6;
/** The walkthroughs, the longest first (WALK_MINUTES); one with no minutes yet first of all; ties keep their order. */
export function longestFirst(walk) {
  const m = (j) => WALK_MINUTES[`${j.size} ${j.group}`] ?? Infinity;
  return walk.map((j, i) => ({ j, i, m: m(j) })).sort((a, b) => (a.m === b.m ? a.i - b.i : b.m > a.m ? 1 : -1)).map((x) => x.j);
}
/**
 * The jobs of the probe world: every part of tools/worlds.mjs in exactly one. A long part alone, the short ones beside
 * it, so that no job is longer than the long walkthroughs (PART_MINUTES: at most ~17 min against 17-20). The parts do
 * not hang on one another: each builds what it plays anew (dist-probe/, dist-grey/) as it did alone, so a job plays
 * them in the order written here, its longest first.
 */
export const WORLDS_JOBS = [['forest'], ['sweet'], ['sweet-grey'], ['sky-grey', 'cache'], ['reserve-grey'], ['sky'], ['sky-late', 'transition'], ['sea'], ['budget'], ['hub', 'hub-forest', 'glade'], ['episodes', 'tree-final'], ['episodes-2'], ['sweet-episodes'], ['forest-seasons'], ['sea-seasons'], ['sweet-seasons'], ['walk', 'travel', 'hub-grey']];
/** A job of the probe world as ci.yml names it in its matrix: its parts joined by " + " (tools/ci-pieces.test.mjs holds the two together). */
export const worldsJobParts = (parts) => [].concat(parts).join(' + ');
/** The parts of a matrix entry of the job "worlds" ("sky-grey + cache", or one part), or null when one is not a part. */
export function partsOf(spec) {
  const parts = String(spec ?? '').split(/\s*[+,]\s*/).map((p) => p.trim()).filter(Boolean);
  return parts.length && parts.every((p) => PARTS.includes(p)) && new Set(parts).size === parts.length ? parts : null;
}

// ---- a push to dev does not play its commit a second time ----
/** The names ci.yml gives the jobs that play the game (tools/ci-pieces.test.mjs holds them to the workflow). */
export const walkJobName = (size, group) => `walkthrough ${size} ${group}`;
/** The name of a job of the probe world: its part, or its parts joined by " + " (pages.yml still plays a part a job). */
export const worldsJobName = (parts) => `worlds (probe world, ${worldsJobParts(parts)})`;
/** Every job that plays the game, by the name GitHub lists it under: what "everything was played" means. */
export const PLAYING_JOBS = [...SIZES.flatMap((size) => piecesOf(size).map((group) => walkJobName(size, group))), ...WORLDS_JOBS.map(worldsJobName)];
const NO_COMMIT = /^0+$/;
const short = (sha) => String(sha ?? '').slice(0, 7);

/**
 * May a push to dev rest on a run already played on its commit (the rule: the head of this file)?
 *   sha, runId - the commit and the run of this push; before - the head dev had before it;
 *   runs       - the runs of ci.yml on `sha`, as GitHub lists them ({ id, event, status, conclusion, head_branch, head_sha });
 *   jobsOf(id) - the jobs of a run ({ name, conclusion }), asked only for a run that may be rested on;
 *   beforeRuns() - the runs of ci.yml on `before`, asked only when (b) is to be decided.
 * `jobsOf` and `beforeRuns` may throw (GitHub did not answer): that is a "no" with the reason.
 * Returns { ok, basis: 'a' | 'b' | null, run: the run rested on | null, why: one line for the log }.
 */
export function rests({ sha, runId, before }, { runs, jobsOf, beforeRuns }) {
  const no = (why) => ({ ok: false, basis: null, run: null, why: `${why}: everything is played` });
  if (!COMMIT.test(String(sha ?? ''))) return no('the commit of this push is not known');
  if (!Array.isArray(runs)) return no('GitHub did not list the runs of this commit');
  const own = String(runId ?? '');
  const others = runs.filter((r) => r && String(r.id) !== own && r.head_sha === sha);
  const usable = others.filter((r) => r.event === 'push' && r.status === 'completed' && r.conclusion === 'success' && typeof r.head_branch === 'string' && !r.head_branch.startsWith('try/'));
  if (!usable.length) {
    if (!others.length) return no(`no other run of ci.yml on ${short(sha)}`);
    const seen = others.slice(0, 5).map((r) => `#${r.id} ${r.event} on ${r.head_branch}: ${r.status === 'completed' ? r.conclusion : r.status}`).join('; ');
    return no(`no completed, successful run by a push on ${short(sha)} (found: ${seen})`);
  }
  const reasons = [];
  let beforeGreen = null;   // asked once, only if a run that played less is met
  for (const run of usable) {
    const name = `run #${run.id} (branch ${run.head_branch})`;
    let jobs;
    try { jobs = jobsOf(run.id); } catch (e) { reasons.push(`${name}: GitHub did not list its jobs (${lastLine(e?.message ?? e)})`); continue; }
    if (!Array.isArray(jobs)) { reasons.push(`${name}: GitHub did not list its jobs`); continue; }
    const result = (job) => jobs.filter((j) => j && j.name === job).map((j) => j.conclusion);
    const failed = jobs.filter((j) => j && j.conclusion !== 'success' && j.conclusion !== 'skipped');
    if (failed.length) { reasons.push(`${name}: its job "${failed[0].name}" ended as ${failed[0].conclusion ?? 'no result'}`); continue; }
    const missing = PLAYING_JOBS.filter((job) => !(result(job).length === 1 && result(job)[0] === 'success'));
    if (!missing.length) return { ok: true, basis: 'a', run, why: `this commit was played whole by ${name}: all ${PLAYING_JOBS.length} jobs that play the game succeeded there, none was skipped` };
    // (b): it played less, by its plan - good only on top of a head of dev that is green itself
    const less = `${name} played less, by its plan (${missing.length} of ${PLAYING_JOBS.length} jobs not played, e.g. "${missing[0]}")`;
    if (beforeGreen === null) {
      if (!COMMIT.test(String(before ?? '')) || NO_COMMIT.test(before)) beforeGreen = { ok: false, why: 'the head dev had before this push is not known' };
      else {
        try {
          const list = beforeRuns();
          if (!Array.isArray(list)) beforeGreen = { ok: false, why: `GitHub did not list the runs of the head before, ${short(before)}` };
          else {
            const onDev = list.filter((r) => r && r.head_sha === before && r.head_branch === GATE && r.event === 'push');
            const green = onDev.find((r) => r.status === 'completed' && r.conclusion === 'success');
            if (green) beforeGreen = { ok: true, why: `the head before, ${short(before)}, is green on ${GATE} (run #${green.id})` };
            else if (!onDev.length) beforeGreen = { ok: false, why: `the head before, ${short(before)}, has no run of ci.yml on ${GATE}` };
            else if (onDev.some((r) => r.status === 'completed' && r.conclusion === 'cancelled') && !onDev.some((r) => r.status === 'completed' && r.conclusion === 'failure')) beforeGreen = { ok: false, why: `the run of the head before, ${short(before)}, on ${GATE} was cancelled (a newer push replaced it before it ended) - nothing is wrong with the commit, its green is just not known` };
            else beforeGreen = { ok: false, why: `the head before, ${short(before)}, is not green on ${GATE} (${onDev.map((r) => `#${r.id}: ${r.status === 'completed' ? r.conclusion : r.status}`).join('; ')})` };
          }
        } catch (e) { beforeGreen = { ok: false, why: `GitHub did not list the runs of the head before (${lastLine(e?.message ?? e)})` }; }
      }
    }
    if (beforeGreen.ok) return { ok: true, basis: 'b', run, why: `${less}, and ${beforeGreen.why}: green by the plan on top of a green head` };
    reasons.push(`${less}, and ${beforeGreen.why}`);
  }
  return no(reasons.join('; '));
}

// ---- a trial on the runner (try.yml): what to try is the name of the branch ----
/** The size that means "a part of the probe world" in the name of a trial branch. */
export const TRY_PROBE = 'probe';
export const TRY_MAX = 10;
/** The piece that means "the whole walkthrough of a size, in one session" in the name of a trial branch. */
export const TRY_ALL = 'all';
/** The whole walkthrough is long: at most this many turns of it at once. */
export const TRY_ALL_MAX = 3;
/**
 * The limits of a turn, by what is played: `runMs` - of one walkthrough process (E2E_RUN_TIMEOUT_MS), `minutes` - of
 * the job that plays it. A piece keeps the limits of the gate (the job "walk" of ci.yml and the pieces of pages.yml,
 * held so by their tests), and a part of the probe world takes them as well; the whole walkthrough is the pieces in one
 * session and has limits of its own. The job is longer than the walkthrough by the install and the download of the build.
 *
 * The numbers (2026-11-20; the slowest seen plus a quarter - one runner is up to 15 % slower than another with the same
 * commit, and each new block of a world adds 30-150 s):
 * - a piece: the slowest of the gate desktop world2, 899 s on one runner (run 44717663093) and at the limit of 1080 s on
 *   a slow one -> 1350 s, a job of 30 minutes; then (2026-12-01) the blocks of the worlds 2-5, the shelf and the board
 *   brought the three slowest pieces of the gate, desktop shop, world2 and tasks2, to 1200-1320 s of 1350 in every green
 *   run (shop: 1260-1320 s in five runs of the day), and desktop shop was killed at the limit on 528f6d0 (run
 *   46721809199) -> 1800 s, a job of 40 minutes. A piece is split, not given more: a new or growing piece is split when
 *   the longest of its times in its last five runs passes 60 % of the limit (1080 s). A slow runner takes up to 1.65
 *   times a fast one with the same commit (2026-12-03: desktop-tall pip 448 s in CI 47130838034, 743 s in 47106437572
 *   and 740 s twice in 47156480085, 6-7 fps against 4 with the same triangles and calls, every block of the piece slower
 *   alike); the longest of five runs is almost surely a slow one, so it is not multiplied again. The pieces past 1080 s
 *   on 2026-12-03 (the longest of their last five runs in CI 46874937949-47156480085; tasks2 split in two 2026-12-05, at
 *   1535 s): desktop tasks2 1532 s, desktop
 *   shop 1395, desktop-tall shop 1385, desktop-tall finale 1380, desktop finale 1335, desktop-tall tasks2 1255, desktop
 *   world2 1242, desktop-tall world2 1195, desktop-tall collect 1102, mobile tasks2 1100 - each is split when it grows
 *   next, and at once when it comes to 85 % of the limit (the warning of tools/run-limit.mjs) twice in a row. Since
 *   2026-12-08 the gate plays no desktop-tall (the customer: «3 - высокий убираем»): its rows above are history, and
 *   the 60 % of a piece is read on desktop now, the slowest size left (offline and without the voice);
 * - the whole walkthrough of the phone: 1817-2281 s in the trials of the day, a turn killed by a flaky block at 2350 s
 *   of its 2400 -> 3000 s, a job of 60 minutes; then, with the hub, the call to the Great Tree, the stars and the
 *   collections of the same day, 2716 s of 3000 on 620013e (91 %: the warning of tools/run-limit.mjs; 1780 s on
 *   410a28e) -> 3600 s, a job of 70 minutes; then (2026-11-30) a slow runner, about 1.45 times the time of a fast one with
 *   the same commit (Pages 46359871247, Nightly 46396075194, the trial 46405314974 on c38d896f/246099d1: the block
 *   heroine from 208-217 s instead of 132 s), takes about 3600 s for the whole walkthrough of 2478 s -> 5400 s, a job of
 *   110 minutes; then (2026-12-05, the lead) by the rule of the parts of the probe world: the fastest of the last whole
 *   sessions (SESSION_SECONDS) times the slowest runner seen against a fast one (SESSION_SLOWEST) within WORLDS_SHARE of
 *   the limit, and the longest seen within it as well - 3067 s x 1.81 = 5551 s -> 7200 s, a job of 135 minutes (its
 *   setup, SESSION_SETUP_MIN, besides). The trial 47502697533 had taken 4717 s of 5400 (87 %).
 * tools/run-limit.mjs warns in the summary of every run whose walkthrough leaves less than 15 % of its limit.
 */
export const TRY_LIMITS = { piece: { runMs: 1_800_000, minutes: 40 }, all: { runMs: 7_200_000, minutes: 135 } };
/** Where the seconds of the whole sessions come from. */
export const SESSION_MEASURED = '2026-12-05, the five last green whole sessions of the phone (pages.yml, nightly.yml, try/mobile/all): the line «walkthrough mobile: N s of …» of the job';
/**
 * s: the whole session of the phone (tools/run-limit.mjs's line), the last five by their run, the newest first - the same
 * 49 blocks but 47367284310 (47): the fast runner 3067-3124 s, the slow one 4717 s (x1.54, the block heroine 760 against
 * 993 s). A new measure goes in at the top and the oldest out: a session grown past the rule fails npm test, not the
 * publication (tools/ci-pieces.test.mjs).
 */
export const SESSION_SECONDS = { 47503616786: 3124, 47502697533: 4717, 47491682961: 3067, 47485838543: 3431, 47367284310: 3762 };
/**
 * How many times as long as on a fast runner the slowest one seen takes (2026-12-05: desktop shop, the slow against the
 * fast of the same commit in five gates, x1.81 - more than SLOWEST_RUNNER, which the probe world's passes cannot take yet).
 */
export const SESSION_SLOWEST = 1.81;
/** min: what the job of a whole session takes besides its walkthrough (pages.yml 47491682961: 55.0 min, the walkthrough 51.1). */
export const SESSION_SETUP_MIN = 4;
// pages.yml (the job "session") and nightly.yml play the whole walkthrough with these very limits - their tests hold them so.
/** The kinds of what the jobs leave for the job that sums them up (the names: `attemptName`). */
export const RESULTS = 'results', TRY_TURN = 'try-turn';
/**
 * A trial branch is try/<size>/<piece>/x<N>/<net|offline>/<the first 7 or more characters of its commit>:
 *   size - one of the four screen sizes, or "probe" (a part of the probe world, tools/worlds.mjs);
 *   piece - a piece of the world of that size (tools/e2e-saves.mjs PIECES), "all" - the whole walkthrough of that
 *           size in one session, as `npm run e2e -- --mode <size>` plays it (x1..x3), or a part of the probe world;
 *   N - how many times it is played at once, 1..10;  net | offline - played with the network or without
 *   (a part of the probe world has its own network scenarios: only "net").
 * Returns { size, piece, n, offline, probe, all, runMs, minutes, title, matrix } (the limits: TRY_LIMITS) or { error } - a name that cannot be read is an error
 * with the reason, never "play everything": a trial nobody asked for proves nothing.
 */
export function tryPlan(branch, commit) {
  const shape = `try/<${[...SIZES, TRY_PROBE].join('|')}>/<piece>/x<1..${TRY_MAX}>/<net|offline>/<commit, 7 characters or more>`;
  // what the name holds is printed like a file name: it is written by whoever pushed the branch
  const bad = (why) => ({ error: `the trial branch "${shown(String(branch ?? ''))}": ${shown(why)}. The name is ${shape}; pieces: ${PIECES.join(', ')} (${UPRIGHT}: ${UPRIGHT_PIECES.join(', ')}), or ${TRY_ALL} (the whole walkthrough, x1..x${TRY_ALL_MAX}); parts of the probe world: ${PARTS.join(', ')}` });
  const parts = String(branch ?? '').split('/');
  if (parts[0] !== 'try') return bad('is not a trial branch (try/...)');
  if (parts.length !== 6) return bad(`has ${parts.length - 1} parts after "try", not 5`);
  const [, size, piece, times, net, sha] = parts;
  const probe = size === TRY_PROBE;
  if (!probe && !SIZES.includes(size)) return bad(`unknown size "${size}"`);
  const all = piece === TRY_ALL;   // the probe world has no such part: the check below refuses it
  if (probe ? !PARTS.includes(piece) : !all && !piecesOf(size).includes(piece)) return bad(probe ? `unknown part of the probe world "${piece}"` : `unknown piece "${piece}" of the size ${size}`);
  const m = /^x([1-9]\d?)$/.exec(times);
  const n = m ? Number(m[1]) : 0;
  if (!m || n > TRY_MAX) return bad(`"${times}" is not x1..x${TRY_MAX}`);
  if (all && n > TRY_ALL_MAX) return bad(`"${times}": the whole walkthrough is played x1..x${TRY_ALL_MAX} at most`);
  if (net !== 'net' && net !== 'offline') return bad(`"${net}" is neither "net" nor "offline"`);
  if (probe && net !== 'net') return bad('a part of the probe world is played with "net" only (it switches the network itself)');
  if (!/^[0-9a-f]{7,64}$/.test(sha)) return bad(`"${sha}" is not the beginning of a commit (7 or more of 0-9a-f)`);
  if (!COMMIT.test(String(commit ?? ''))) return bad('the commit of the branch is not known');
  if (!commit.startsWith(sha)) return bad(`names the commit ${sha}, but points at ${short(commit)}`);
  return {
    size, piece, n, offline: net === 'offline', probe, all, ...(all ? TRY_LIMITS.all : TRY_LIMITS.piece),
    title: `${piece} ${size} x${n}${net === 'offline' ? ' offline' : ''}`,
    matrix: { include: Array.from({ length: n }, (_, i) => ({ turn: i + 1 })) },
  };
}

/**
 * The end of a trial: `turns` - what each turn left ({ turn, ok, error }), `n` - how many were asked for.
 * Returns { ok, green, lines }: a turn that left nothing counts as red.
 */
export function tryResult(turns, n) {
  const byTurn = new Map((Array.isArray(turns) ? turns : []).filter((t) => t && Number.isInteger(t.turn)).map((t) => [t.turn, t]));
  const lines = [];
  let green = 0;
  for (let turn = 1; turn <= n; turn++) {
    const t = byTurn.get(turn);
    if (t?.ok === true) { green++; continue; }
    lines.push(`turn ${turn}: ${t ? 'RED' : 'RED - it left no result (the job did not come to its end)'}`);
    for (const l of String(t?.error ?? '').split('\n').filter(Boolean).slice(0, 30)) lines.push(`  ${shown(l)}`);
  }
  lines.unshift(`${green} of ${n} green`);
  return { ok: green === n, green, lines };
}

// ---- a job played again leaves its results again: the last attempt is chosen here, by its number ----
// A job that is played again (gh run rerun) uploads what it leaves under the same name, and the run then holds both.
// Which of the two a download by name or by pattern takes is not ours to say: on 2026-11-18 a walkthrough passed on its
// third attempt and "check" still read the failure of the second one (the newer artifact had the smaller id). So the
// name carries the number of the attempt, every artifact is downloaded into a folder of its own, and the choice is
// made here.
/** The name of what a job leaves: `<kind>-<what>-a<attempt>`, e.g. results-mobile-shop-a2, try-turn-3-a1. */
export const attemptName = (kind, what, attempt) => `${kind}-${what}-a${attempt}`;
/**
 * Of the folders `names` (one an artifact), the one of the highest attempt for each `what` of the kind `kind`.
 * Returns { chosen: [{ what, attempt, name, attempts }] in the order of `what`, ignored: the names that are not
 * `<kind>-<what>-a<attempt>` }. `attempts` - every attempt found for it, ascending.
 */
export function lastAttempts(names, kind) {
  const shape = new RegExp(`^${kind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(.+)-a([1-9]\\d*)$`);
  const by = new Map(), ignored = [];
  for (const name of Array.isArray(names) ? names : []) {
    const m = typeof name === 'string' ? shape.exec(name) : null;
    if (!m) { ignored.push(String(name)); continue; }
    const what = m[1], attempt = Number(m[2]);
    const had = by.get(what) ?? { what, attempt: 0, name: '', attempts: [] };
    had.attempts.push(attempt);
    if (attempt > had.attempt) { had.attempt = attempt; had.name = name; }
    by.set(what, had);
  }
  const chosen = [...by.values()].map((c) => ({ ...c, attempts: [...new Set(c.attempts)].sort((a, b) => a - b) }))
    .sort((a, b) => (a.what < b.what ? -1 : a.what > b.what ? 1 : 0));
  return { chosen, ignored };
}
/** The folders right under `dir` (one an artifact, as download-artifact lays out a download by pattern); none if there is no `dir`. */
const foldersOf = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);
/** One line a choice, for the log: which attempt was taken of which. */
const attemptLine = (c) => `${c.what}: attempt ${c.attempt}${c.attempts.length > 1 ? ` (the last of ${c.attempts.join(', ')})` : ''}`;

/**
 * The text of the failure in the log of one turn: the errors the walkthrough lists (the block "ERRORS:" of
 * tools/shot.mjs), the lines of the steps with a tool of their own ("worlds: ...", "failures: ...", "update: ...") and
 * every line that says FAILED; with none of them,
 * the end of the log. For the summary of the run: at most 30 lines.
 */
export function turnError(log) {
  const lines = String(log ?? '').split('\n').map((l) => l.replace(/\s+$/, ''));
  const out = [];
  const add = (l) => { if (l && !out.includes(l)) out.push(l); };
  let inErrors = false;
  for (const l of lines) {
    if (l === 'ERRORS:') { inErrors = true; continue; }
    if (inErrors && (l.startsWith('[e2e]') || l === '')) inErrors = false;
    if (inErrors || /^(?:worlds|failures|update): /.test(l) || /\bFAILED\b/.test(l)) add(l);
  }
  if (!out.length) for (const l of lines.filter(Boolean).slice(-15)) add(l);
  return out.slice(0, 30).join('\n');
}

// ---- a job of the probe world plays its parts one after another, each its own result ----
/** What a job of the probe world leaves for "check": parts-<job>-a<attempt>/<part>.json. */
export const PARTS_KIND = 'parts';
/** The folder the job writes a result a part into (uploaded whatever happened). */
export const PARTS_DIR = 'worlds-parts';

/**
 * The parts of one job of the probe world (`spec`: "sky-grey + cache"), each alone, as a job of its own played it:
 * `node tools/worlds.mjs dist --only <part>`, a process of its own, its log in worlds-<part>.log and on the screen,
 * within PART_TIMEOUT_MS. A part that fails does not stop the next: every part ends with its line and its result
 * (PARTS_DIR/<part>.json: { part, ok, minutes, why }). Exit 1 when any of them failed, 2 for a part that is no part.
 * `run(part)` - the play of one part (a stand-in in the unit tests): resolves { code, why }.
 */
export async function playParts(spec, env = process.env, run = (part) => runPart(part, env), dir = PARTS_DIR) {
  const parts = partsOf(spec);
  if (!parts) { console.error(`[ci] worlds: "${shown(String(spec ?? ''))}" is not parts of tools/worlds.mjs joined by " + " (${PARTS.join(', ')})`); return 2; }
  mkdirSync(dir, { recursive: true });
  const out = [];
  for (const part of parts) {
    console.log(`[ci] worlds part ${part}: start`);
    const t0 = Date.now(); /* clock: log-time */
    let r;
    try { r = await run(part); } catch (e) { r = { code: 1, why: lastLine(e?.message ?? e) }; }
    const ok = r.code === 0, minutes = Math.round((Date.now() - t0) / 6000) / 10; /* clock: log-time */
    const res = { part, ok, minutes, why: ok ? '' : r.why || `exit ${r.code}` };
    writeFileSync(join(dir, `${part}.json`), JSON.stringify(res));
    console.log(`[ci] worlds part ${part}: ${ok ? 'passed' : `FAILED (${res.why})`} in ${minutes} min`);
    out.push(res);
  }
  const bad = out.filter((r) => !r.ok);
  console.log(`[ci] worlds: ${out.length - bad.length} of ${out.length} parts passed${bad.length ? `; FAILED: ${bad.map((r) => r.part).join(', ')}` : ''}`);
  return bad.length ? 1 : 0;
}

/** One part, as the job of a part played it: tools/worlds.mjs on dist/ with --only, its output on the screen and in worlds-<part>.log. */
function runPart(part, env) {
  return new Promise((done) => {
    const log = createWriteStream(join(root, `worlds-${part}.log`));
    const cp = spawn(process.execPath, [join(root, 'tools', 'worlds.mjs'), 'dist', '--only', part], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => cp.kill('SIGKILL'), PART_TIMEOUT_MS); /* clock: stuck-guard */
    for (const s of [cp.stdout, cp.stderr]) s.on('data', (d) => { process.stdout.write(d); log.write(d); });
    cp.on('error', (e) => { clearTimeout(timer); log.end(); done({ code: 1, why: `did not start: ${e.message}` }); });
    cp.on('close', (code, signal) => {
      clearTimeout(timer); log.end();
      done({ code: code ?? 1, why: signal ? `stopped by ${signal}${signal === 'SIGKILL' ? ` (the limit of a part, ${PART_TIMEOUT_MS / 60000} min)` : ''}` : `exit ${code}` });
    });
  });
}

/** The results the jobs of the probe world left in `from` (a folder an artifact): the last attempt of every job, its parts. */
export function readParts(from) {
  const { chosen } = lastAttempts(foldersOf(from), PARTS_KIND), found = [];
  for (const c of chosen) {
    for (const e of readdirSync(join(from, c.name))) {
      if (!e.endsWith('.json')) continue;
      try { found.push({ ...JSON.parse(readFileSync(join(from, c.name, e), 'utf8')), job: attemptLine(c) }); } catch { /* an unreadable result is no result */ }
    }
  }
  return found;
}

/**
 * The parts of the probe world in the log of "check": a line a part in the order of PARTS, and the count. Planned
 * (`planned` 'true'), every part must have passed - exactly the parts of PARTS, each once; not planned, none was played.
 * Returns { ok, lines, bad }.
 */
export function partsResult(found, planned) {
  const lines = [], list = Array.isArray(found) ? found : [];
  const by = new Map();
  for (const r of list) if (r && typeof r.part === 'string') by.set(r.part, [...(by.get(r.part) ?? []), r]);
  if (planned !== 'true') {
    lines.push(`probe world: not planned - ${list.length ? `yet ${list.length} part(s) left a result` : 'no part played'}`);
    return { ok: !list.length, lines, bad: list.length ? 'parts of the probe world played, though not planned' : '' };
  }
  const missing = [], failed = [], twice = [];
  for (const part of PARTS) {
    const rs = by.get(part) ?? [];
    if (rs.length > 1) twice.push(part);
    const r = rs[0];
    if (!r) { missing.push(part); lines.push(`  ${part}: NO RESULT`); continue; }
    if (!r.ok) failed.push(part);
    lines.push(`  ${part}: ${r.ok ? 'passed' : `FAILED (${r.why || 'no reason given'})`} in ${r.minutes} min - ${r.job}`);
  }
  const other = [...by.keys()].filter((p) => !PARTS.includes(p));
  const passed = PARTS.length - missing.length - failed.length;
  lines.unshift(`parts of the probe world: ${passed} of ${PARTS.length} passed${missing.length ? `, ${missing.length} without a result` : ''}${failed.length ? `, ${failed.length} failed` : ''}`);
  const bad = [missing.length && `no result of ${missing.join(', ')}`, failed.length && `failed: ${failed.join(', ')}`,
    twice.length && `played by two jobs: ${twice.join(', ')}`, other.length && `not parts of tools/worlds.mjs: ${other.map(shown).join(', ')}`].filter(Boolean).join('; ');
  return { ok: !bad, lines, bad };
}

// ---- command line ----
function main(argv, env) {
  const [cmd, ...rest] = argv;
  if (cmd === 'plan' || cmd === 'pick') {
    let changed;
    if (cmd === 'pick') changed = { files: rest, why: 'the files given on the command line' };
    else {
      const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
      changed = changedFiles({ event: env.CI_EVENT, ref: env.CI_REF, prBase: env.CI_PR_BASE }, git);
    }
    // the walkthrough among them: which of its blocks the changed lines lie in (tools/shot-blocks.mjs), asked of git
    let scenario = null;
    if (Array.isArray(changed.files) && changed.files.includes(SCENARIO_FILE)) {
      if (cmd === 'pick') scenario = { names: null, why: 'pick does not read the lines of a change' };
      else scenario = scenarioOf(changed.base, (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }));
    }
    let plan = pick(changed.files, WORLDS, scenario);
    // A push to dev: this very commit may have been played already, green, on its branch (`rests`).
    if (cmd === 'plan' && env.CI_EVENT === 'push' && env.CI_REF === `refs/heads/${GATE}`) {
      const rest = restsOnGitHub(env);
      console.log(`[ci] a push to ${GATE}: ${rest.why}`);
      if (rest.ok) plan = rested(plan, rest);
      else plan = { ...plan, reason: `a push to ${GATE}, and no run of this commit to rest on - ${rest.why}` };
    }
    const out = outputs(plan, changed);
    console.log(`[ci] plan\n${out.report}\n[ci] outputs: walk=${out.walk} worlds=${out.worlds} whole=${out.whole}\n[ci] jobs=${out.jobs}\n[ci] matrix=${out.matrix}`);
    if (cmd === 'plan' && env.GITHUB_OUTPUT) {
      // The report holds file names: a delimiter nobody can guess keeps a name from ending the value early.
      const mark = `end_${randomUUID()}`;
      appendFileSync(env.GITHUB_OUTPUT, `walk=${out.walk}\nwhole=${out.whole}\nworlds=${out.worlds}\njobs=${out.jobs}\nmatrix=${out.matrix}\nreport<<${mark}\n${out.report}\n${mark}\n`);
    }
    return 0;
  }
  if (cmd === 'check' && !rest.length) {
    const v = verdict({ plan: env.PLAN_RESULT, build: env.BUILD_RESULT, walk: env.WALK_RESULT, worlds: env.WORLDS_RESULT }, { walk: env.PLAN_WALK, worlds: env.PLAN_WORLDS });
    for (const l of v.lines) console.log(`[ci] ${l}`);
    console.log(`[ci] the plan of this run:\n${env.PLAN_REPORT || '  (the plan left no report)'}`);
    if (!v.combine) console.log('[ci] the checks over all sizes (tools/e2e.mjs --combine) are NOT run: they need every size played whole, and no walkthrough was planned');
    const skipped = v.lines.filter((l) => l.endsWith('SKIPPED BY THE PLAN')).map((l) => l.split(':')[0]);
    // A notice on the page of the run: a green "check" that played less than everything says so without opening the log.
    if (v.ok && skipped.length) console.log(`::notice title=check::skipped by the plan: ${skipped.join(', ')} - ${(env.PLAN_REPORT || 'no report').split('\n')[0].replace(/::/g, ':')}`);
    if (!v.ok) { console.error(`[ci] FAILED:\n  ${v.bad.join('\n  ')}`); return 1; }
    console.log('[ci] PASSED: every job ended as planned');
    return 0;
  }
  if (cmd === 'results' && rest.length === 2) {
    // rest[0]: the folder the results were downloaded into, a folder an artifact (results-<size>-<group>-a<attempt>);
    // rest[1]: the folder tools/e2e.mjs --combine reads - the files of the last attempt of every walkthrough
    const from = resolve(rest[0]), to = resolve(rest[1]);
    const { chosen, ignored } = lastAttempts(foldersOf(from), RESULTS);
    mkdirSync(to, { recursive: true });
    for (const c of chosen) { cpSync(join(from, c.name), to, { recursive: true }); console.log(`[ci] results of ${attemptLine(c)}`); }
    for (const name of ignored) console.log(`[ci] not the results of a walkthrough, left out: ${shown(name)}`);
    if (!chosen.length) console.log(`[ci] no results of a walkthrough in ${shown(rest[0])}: the checks over all sizes will say what is missing`);
    // how many walkthroughs left results against how many were planned (PLAN_JOBS, "<size>:<group>,..."): the count of a run
    const planned = String(env.PLAN_JOBS ?? '').split(',').filter(Boolean).length;
    if (planned) console.log(`[ci] walkthroughs that left results: ${chosen.length} of ${planned} planned`);
    return 0;
  }
  if (cmd === 'worlds' && rest.length === 1) return playParts(rest[0], env);
  if (cmd === 'parts' && rest.length === 1) {
    // rest[0]: the folder the results of the jobs of the probe world were downloaded into, a folder an artifact
    // (parts-<job>-a<attempt>, each with <part>.json for the parts it played); PLAN_WORLDS: whether they were planned
    const p = partsResult(readParts(resolve(rest[0])), env.PLAN_WORLDS);
    for (const l of p.lines) console.log(`[ci] ${l}`);
    if (!p.ok) { console.error(`[ci] FAILED: ${p.bad}`); return 1; }
    return 0;
  }
  if (cmd === 'try' && rest.length === 2) {
    const t = tryPlan(rest[0], rest[1]);
    if (t.error) { console.error(`[ci] ${t.error}`); return 1; }
    const what = t.probe ? `the part "${t.piece}" of the probe world` : `${t.all ? 'the whole walkthrough' : `the piece "${t.piece}"`} in the size ${t.size}, ${t.offline ? 'without the network' : 'with the network'}`;
    console.log(`[ci] trial: ${t.title} (${what}, ${t.n} time(s); a walkthrough within ${t.runMs / 60000} min, a turn within ${t.minutes} min)`);
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `size=${t.size}\npiece=${t.piece}\nn=${t.n}\noffline=${t.offline ? 'true' : 'false'}\nprobe=${t.probe ? 'true' : 'false'}\nall=${t.all ? 'true' : 'false'}\nrun_ms=${t.runMs}\nminutes=${t.minutes}\ntitle=${t.title}\nmatrix=${JSON.stringify(t.matrix)}\n`);
    return 0;
  }
  if (cmd === 'try-turn' && rest.length === 3) {
    // rest: the number of the turn, the outcome of its step as GitHub names it (success, failure...), its log
    const turn = Number(rest[0]);
    if (!Number.isInteger(turn) || turn < 1 || turn > TRY_MAX) { console.error(`[ci] try-turn: "${rest[0]}" is not 1..${TRY_MAX}`); return 2; }
    const ok = rest[1] === 'success';
    let log = '';
    try { log = readFileSync(resolve(rest[2]), 'utf8'); } catch { /* no log: the step did not start */ }
    const left = { turn, ok, error: ok ? '' : turnError(log) || `the step ended as "${rest[1]}" and left no log` };
    writeFileSync(`turn-${turn}.json`, JSON.stringify(left));
    console.log(`[ci] turn ${turn}: ${ok ? 'green' : `RED\n${left.error}`}`);
    return 0;
  }
  if (cmd === 'try-result' && rest.length === 2) {
    // rest[0]: the folder with what the turns left (turn-<i>.json, anywhere under it); rest[1]: how many were asked for
    const n = Number(rest[1]);
    if (!Number.isInteger(n) || n < 1 || n > TRY_MAX) { console.error(`[ci] try-result: "${rest[1]}" is not 1..${TRY_MAX}`); return 2; }
    // a folder an artifact (try-turn-<turn>-a<attempt>): of a turn played again, only its last attempt is read
    const turns = [], from = resolve(rest[0]);
    const { chosen } = lastAttempts(foldersOf(from), TRY_TURN);
    for (const c of chosen) {
      console.log(`[ci] turn ${attemptLine(c)}`);
      for (const e of readdirSync(join(from, c.name))) {
        if (!/^turn-\d+\.json$/.test(e)) continue;
        try { turns.push(JSON.parse(readFileSync(join(from, c.name, e), 'utf8'))); } catch { /* an unreadable result is no result */ }
      }
    }
    const r = tryResult(turns, n);
    for (const l of r.lines) console.log(`[ci] ${l}`);
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${r.lines[0]}\n\n\`\`\`\n${r.lines.slice(1).join('\n') || 'every turn passed'}\n\`\`\`\n`);
    return r.ok ? 0 : 1;
  }
  console.error('[ci] usage: node tools/ci-pieces.mjs plan | pick <file>... | check | results <from> <to> | worlds <part>[ + <part>...] | parts <folder> | try <branch> <commit> | try-turn <turn> <outcome> <log> | try-result <folder> <n>');
  return 2;
}

/**
 * The blocks of the walkthrough a branch changed (`changedBlocks`): the file at `base` and at HEAD and the lines that
 * differ, asked of `git`. Anything git does not answer is { names: null, why } - everything is played.
 */
export function scenarioOf(base, git) {
  try {
    if (!COMMIT.test(String(base ?? ''))) return { names: null, why: 'the commit to compare with is not known' };
    const before = git(['show', `${base}:${SCENARIO_FILE}`]), after = git(['show', `HEAD:${SCENARIO_FILE}`]);
    return changedBlocks(before, after, git(['diff', '-U0', '--no-renames', base, 'HEAD', '--', SCENARIO_FILE]));
  } catch (e) {
    return { names: null, why: `git did not give the lines of ${SCENARIO_FILE} (${lastLine(e?.message ?? e)})` };
  }
}

/** The plan of a push to dev that rests on a run of its commit: nothing is played again, and the report says on what. */
export function rested(plan, rest) {
  return { ...plan, all: false, play: [], walk: [], worlds: false, rests: { basis: rest.basis, run: rest.run.id }, reason: `a push to ${GATE} that rests on run #${rest.run.id} (branch ${rest.run.head_branch}), basis (${rest.basis}) - ${rest.why}. Not played again here: the walkthroughs and the probe world` };
}

/** How long one question to GitHub may take, ms: a question that hangs is a "no", not a job "plan" that hangs with it. */
export const GH_TIMEOUT_MS = 10000;

/**
 * `rests` asked of GitHub with the token of the job (`gh api`, the permission "actions: read"). A question that fails
 * in any way - no such program, a refusal, an answer that is not JSON, no answer within the limit - is a "no".
 * CI_GH names the program to ask instead of `gh` and CI_GH_TIMEOUT_MS the limit of one question: the unit tests ask a
 * stand-in, never the network.
 */
function restsOnGitHub(env) {
  const repo = env.GITHUB_REPOSITORY ?? '';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { ok: false, basis: null, run: null, why: 'the repository of this run is not known: everything is played' };
  const limit = Number(env.CI_GH_TIMEOUT_MS) > 0 ? Number(env.CI_GH_TIMEOUT_MS) : GH_TIMEOUT_MS;
  const api = (path) => JSON.parse(execFileSync(env.CI_GH || 'gh', ['api', '-H', 'Accept: application/vnd.github+json', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, timeout: limit, killSignal: 'SIGKILL' }));
  const runsOf = (sha) => api(`repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}&per_page=100`).workflow_runs;
  let runs = null, failed = '';
  try { runs = runsOf(env.CI_SHA); } catch (e) { failed = lastLine(e?.message ?? e); }
  if (!Array.isArray(runs)) return { ok: false, basis: null, run: null, why: `GitHub did not list the runs of this commit${failed ? ` (${failed})` : ''}: everything is played` };
  return rests({ sha: env.CI_SHA, runId: env.GITHUB_RUN_ID, before: env.CI_BEFORE }, {
    runs,
    jobsOf: (id) => api(`repos/${repo}/actions/runs/${id}/jobs?filter=latest&per_page=100`).jobs,
    beforeRuns: () => runsOf(env.CI_BEFORE),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2), process.env);
