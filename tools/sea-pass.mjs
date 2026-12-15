// The walkthrough of the sea, as the part "sea" of tools/worlds.mjs (in the published build) and of tools/sea-grey.mjs:
// its environment and the check of its report. Node's own modules only, nothing else imported statically: the chain the
// CI plan loads (tools/worlds.mjs -> here) must not pull a package (tools/ci-pieces.test.mjs).

import { readNeed, worldPassProblems } from './world-pass.mjs';

/** The id of the sea (src/worlds/sea/index.ts). */
export const SEA = 'sea';
/**
 * What its description must hold: the numbers of the world template (docs/13-worlds.md) - the sea is published
 * (2026-11-24), a grey build's lesser numbers (WORLD-12) are not enough for it.
 */
export const NEED = 'template';
/**
 * The kinds of the description the walkthrough must have done in its own order: the chains, the cutscenes (the opening,
 * the pearl's return), the tour, the secrets, Bulchik the pet (found after Bulk's chain), the finale. The pearls in the world are taken inside the chains (as the Sweet Land's rubies), not as items of their own:
 * the finale waits for them, so a finale done says they were.
 */
export const PASS_KINDS = ['chain', 'scene', 'flyover', 'secret', 'pet', 'finale'];
/** The pearls of the artifact that lie in the sea (WORLD-08): in the corals and in the cabin. */
export const PARTS_IN_WORLD = 2;
/** The sea's secrets (src/worlds/sea/secrets.ts SEA_SECRETS). */
export const SECRETS = ['ship_chest', 'bubble_lift', 'echo_shells', 'whale', 'sea_grotto'];
/**
 * The tasks played in the sea (by "<character> <step>") and the skill each records: Khvylia's shell lock
 * (src/worlds/sea/lock.ts, `compose`) and Pantsyr's second half (WORLD-18, `pattern`).
 */
export const WORLD_SKILLS = { 'khvylia 0': 'compose', 'pantsyr 0': 'pattern' };

/**
 * The limit of the sea's walkthrough in tools/worlds.mjs, ms. It is the longest world walked there: on the CI runner
 * (swiftshader, ~1 fps) it took 8.4-10 min of the shared 10 (E2E_RUN_TIMEOUT_MS, 600000) - its chains 5.5-6.3 min,
 * the secrets 1-1.5, the two cut-scenes half a minute - and was killed at 10 once. Twice the slowest seen, inside the
 * job's 30 minutes with its setup (.github/workflows/ci.yml "worlds", tools/ci-pieces.test.mjs).
 * 26 minutes since 2026-12-04, as the Sweet Land's: the most the job "worlds" of pages.yml holds with its setup (30
 * minutes, 4 kept for npm ci and the build). The parts were over 60 % of their 20 already (the runner, CI
 * 47204979411: forest 12.7, sea 12.3, sky 13.6 min) and the three deliberate mistakes of every task (LEARN-10) add
 * 0.2-1 min on a Mac (8:45 -> 8:59, 8:54 -> 9:23, 9:45 -> 10:45, forest / sea / sky): about 13 min of 26, 50 % on the runner now.
 * 28 minutes since 2026-12-04 evening (the lead: a walkthrough on the slowest runner, 1.65 times its longest seen,
 * within 80 % of its limit - tools/ci-pieces.mjs PASS_SECONDS, WORLDS_SHARE): the sea's 802 s, some 22 min on the slowest, 79 % of 28; the part's limit (40) holds it
 * with the part's start. Since 2026-12-06 by the fast runner's shortest of 20 gates times 1.65 (the longest seen ran on
 * a slow runner already): the sea's 773 s, some 21.3 min on the slowest, 76 % of 28 (the longest seen 1021 s, 61 %) -
 * the nearest of the worlds to its 80 %: some 815 s on the fast runner reach it.
 */
export const PASS_TIMEOUT_MS = 28 * 60000;

/** The limit of the sea's walkthrough: E2E_RUN_TIMEOUT_MS when it is set (a run asks its own), PASS_TIMEOUT_MS else. */
export function passTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : PASS_TIMEOUT_MS;
}

/**
 * The environment of tools/shot.mjs for the sea's walkthrough in the phone size, its report written to `out`. The
 * seasons are the part "sea-seasons"'s (tools/worlds.mjs SEASONS_PASSES).
 */
export function passEnv(base, out) {
  return { ...base, E2E_WORLD: SEA, E2E_WORLD_NEED: NEED, E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_SEASONS: 'apart' };
}

/**
 * What is wrong with the report of the walkthrough (`report`: the parsed E2E_WORLD_OUT, null - none): [] when it came to
 * its end, online, every kind done, its description checked against the numbers of the template.
 */
export function passProblems(report, size = 'mobile') {
  const out = worldPassProblems(report, { world: SEA, kinds: PASS_KINDS, parts: PARTS_IN_WORLD, secrets: SECRETS, skills: WORLD_SKILLS }, size);
  const want = readNeed(NEED).label;
  if (report && report.need !== want) out.push(`its description was checked against ${report.need ?? 'nothing the report shows'}, not ${want}`);
  return out;
}
