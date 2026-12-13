// The walkthrough of the forest in the published build, as the part "forest" of tools/worlds.mjs: its environment and
// the check of its report (as tools/sea-pass.mjs for the sea). Node's own modules only, nothing else imported
// statically: the chain the CI plan loads (tools/worlds.mjs -> here) must not pull a package (tools/ci-pieces.test.mjs).

import { readNeed, worldPassProblems } from './world-pass.mjs';

/** The id of the forest (src/worlds/forest/index.ts). */
export const FOREST = 'forest';
/**
 * What its description must hold: the numbers of the world template (docs/13-worlds.md) - the forest is published, a
 * grey build's lesser numbers (WORLD-12) are not enough for it.
 */
export const NEED = 'template';
/**
 * The kinds of the description the walkthrough must have done in its own order: the chains, the cutscenes (the opening,
 * the return), the tour, the secrets, the owlet (the pet, found after Mudrena's chain), the finale. The two leaves of the
 * Emerald are taken inside the chains, as the sea's pearls: the finale waits for them, so a finale done says they were.
 */
export const PASS_KINDS = ['chain', 'scene', 'flyover', 'secret', 'pet', 'finale'];
/** The leaves of the artifact that lie in the forest (WORLD-08): in the hollow and in the maze. */
export const PARTS_IN_WORLD = 2;
/** The forest's secrets (src/worlds/forest/secrets.ts FOREST_SECRETS). */
export const SECRETS = ['cave', 'bounce', 'fireflies', 'ring', 'roots', 'hollow'];
/** The task played in the forest (by "<character> <step>") and the skill it records: Mudrena's steps to her hollow (WORLD-16). */
export const WORLD_SKILLS = { 'mudrena 1': 'series' };

/**
 * The limit of the forest's walkthrough in tools/worlds.mjs, ms: the sea's (tools/sea-pass.mjs PASS_TIMEOUT_MS), a world of
 * the same size and as many chains. Inside the job's 30 minutes (.github/workflows "worlds"), with its setup.
 * 26 minutes since 2026-12-04, as the Sweet Land's: the most the job "worlds" of pages.yml holds with its setup (30
 * minutes, 4 kept for npm ci and the build). The parts were over 60 % of their 20 already (the runner, CI
 * 47204979411: forest 12.7, sea 12.3, sky 13.6 min) and the three deliberate mistakes of every task (LEARN-10) add
 * 0.2-1 min on a Mac (8:45 -> 8:59, 8:54 -> 9:23, 9:45 -> 10:45, forest / sea / sky): about 13 min of 26, 50 % on the runner now.
 * 35 minutes since 2026-12-04 evening (the lead: a walkthrough on the slowest runner, 1.65 times its longest seen,
 * within 80 % of its limit - tools/ci-pieces.mjs PASS_SECONDS, WORLDS_SHARE): the forest's 1003 s, some 27.6 min on the slowest, 79 % of 35; the part's limit (40) holds it
 * with the part's start. Since 2026-12-06 by the fast runner's shortest of 20 gates times 1.65 (the longest seen ran on
 * a slow runner already): the forest's 759 s, some 20.9 min on the slowest, 60 % of 35 (the longest seen 1037 s, 49 %).
 */
export const PASS_TIMEOUT_MS = 35 * 60000;

/** The limit of the forest's walkthrough: E2E_RUN_TIMEOUT_MS when it is set (a run asks its own), PASS_TIMEOUT_MS else. */
export function passTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : PASS_TIMEOUT_MS;
}

/**
 * The environment of tools/shot.mjs for the forest's walkthrough in the phone size, its report written to `out`. The
 * seasons are the part "forest-seasons"'s (tools/worlds.mjs SEASONS_PASSES).
 */
export function passEnv(base, out) {
  return { ...base, E2E_WORLD: FOREST, E2E_WORLD_NEED: NEED, E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_SEASONS: 'apart' };
}

/**
 * What is wrong with the report of the walkthrough (`report`: the parsed E2E_WORLD_OUT, null - none): [] when it came to
 * its end, online, every kind done, its description checked against the numbers of the template.
 */
export function passProblems(report, size = 'mobile') {
  const out = worldPassProblems(report, { world: FOREST, kinds: PASS_KINDS, parts: PARTS_IN_WORLD, secrets: SECRETS, skills: WORLD_SKILLS }, size);
  const want = readNeed(NEED).label;
  if (report && report.need !== want) out.push(`its description was checked against ${report.need ?? 'nothing the report shows'}, not ${want}`);
  if (report) out.push(...mazeProblems(report.check?.maze));
  if (report) out.push(...perchProblems(report.check?.perch));
  return out;
}

/**
 * The maze at the end of the pass (`__game.worldCheck().maze`, src/worlds/forest/index.ts; the customer's word of
 * 2026-11-26): walked through, every row is full and no ring is empty, each row filled by its right stone's jump (none
 * put there by a reload); the pass takes a wrong way at its first fork and comes back, twice (src/worlds/forest/maze.ts
 * `cheat`), so a stone of a wrong way has hopped back at least once - and the second wrong way lights the right one,
 * of which the cat tells: that word was turned away by the planner behind "try again" until it waited for the quiet
 * after it (VOICE-17), so the pass holds the forest to having said it.
 */
export function mazeProblems(m) {
  if (!m) return ['the forest reported nothing of its maze (__game.worldCheck)'];
  const out = [];
  if (m.filled !== m.forks || m.rings !== 0) out.push(`the maze walked through shows ${m.filled} of ${m.forks} rows full, ${m.rings} ring(s) empty`);
  if (m.fills !== m.forks) out.push(`${m.fills} stone(s) of the right ways jumped into their rings, ${m.forks} expected (one a fork)`);
  if (m.refusals < 1) out.push('no stone of a wrong way hopped back: the pass walked a wrong way and back at its first fork');
  if (!(m.glowAsked >= 1)) out.push('the second wrong way at the first fork did not ask for the cat\'s word of the glowing path (forest_maze_glow)');
  else if (!(m.glowSaid >= 1)) out.push(`the cat's word of the glowing path was asked for ${m.glowAsked} time(s) and never said: it waited too long behind "try again" or was turned away`);
  return out;
}

/**
 * The place to sit on the mushroom house's roof (src/game/perch.ts; the customer's word of 2026-12-08 «Сидение так —
 * годится»), played by tools/world-pass.mjs after the world's items: the button came, a press sat her (the clip Sit),
 * a move got her up and she walked off.
 */
export function perchProblems(p) {
  if (!p) return ['the forest reported nothing of the place to sit on the mushroom house (__game.perchAt)'];
  const out = [];
  if (!p.button) out.push('on the roof of the mushroom house the button «Посидіти» did not come');
  else if (!p.sat) out.push('the button «Посидіти» pressed, she did not sit (the clip Sit did not play)');
  else if (!p.up) out.push(`sitting, a move did not get her up and walking (she went ${p.moved} m)`);
  return out;
}
