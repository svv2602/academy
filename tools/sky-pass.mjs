// The walkthrough of the published Sky Islands, as a part "sky" of tools/worlds.mjs will play it in the published build
// once they are published: its environment and the check of its report. The world's own lists (its secrets, its rays in
// the world, the tasks played in it, the kinds) are the grey build's (tools/sky-grey.mjs), one list for both; what
// differs is the need - the numbers of the world template, not a grey build's lesser ones (WORLD-12).
import { PARTS_IN_WORLD, PASS_KINDS, PASS_TIMEOUT_MS, SECRETS, SKY, WORLD_SKILLS } from './sky-grey.mjs';
import { readNeed, worldPassProblems } from './world-pass.mjs';

export { PARTS_IN_WORLD, PASS_KINDS, PASS_TIMEOUT_MS, SECRETS, SKY, WORLD_SKILLS };
/** What its description must hold once published: the numbers of the world template (docs/13-worlds.md). */
export const NEED = 'template';

/** The limit of the walkthrough: E2E_RUN_TIMEOUT_MS when it is set (a run asks its own), PASS_TIMEOUT_MS else. */
export function passTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : PASS_TIMEOUT_MS;
}

/** The environment of tools/shot.mjs for the walkthrough in the phone size, with the voice, its report written to `out`. */
// The part "sky" plays the world's items and the checks that read what they did; the steps after them - what needs only
// the world done - are the part "sky-late"'s, from the save of the world done (2026-12-12: the part "sky" came to 25-26
// min of its 35 on the runner, 74 %). Its seasons have parts of their own (tools/worlds.mjs SEASONS_PASSES).
export function passEnv(base, out) {
  return { ...base, E2E_WORLD: SKY, E2E_WORLD_NEED: NEED, E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' };
}

/**
 * The late steps of the Sky Islands (tools/world-pass.mjs E2E_WORLD_ONLY=late; the report's `late`): the easel, the
 * place of the cloud potion, Veterok's ask of the light potion, Mertsal's wings, Chirika's letter, the time of day, the
 * place to sit, the rounds to the hub.
 */
export const LATE_STEPS = ['easel', 'potion', 'ask', 'wings', 'letter', 'hours', 'perch', 'rounds'];
/** The limit of the late steps: E2E_RUN_TIMEOUT_MS when it is set, else 25 min (some 6 on a fast runner). */
export const LATE_TIMEOUT_MS = 25 * 60000;
export function lateTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : LATE_TIMEOUT_MS;
}

/** The environment of tools/shot.mjs for the late steps: the save of the world done (tools/e2e-saves.mjs WORLD_DONE). */
export function lateEnv(base, out) {
  return { ...base, E2E_WORLD: SKY, E2E_WORLD_NEED: NEED, E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: 'late', E2E_WORLD_SKIP: '', E2E_WORLD_SEASONS: 'apart' };
}

/** What is wrong with the report of the late steps: [] when it came to its end online and played every one of LATE_STEPS. */
export function lateProblems(report, size = 'mobile') {
  if (!report) return ['no report: the pass ended before its late steps were played'];
  const out = [];
  if (report.world !== SKY) out.push(`the report is of the world "${report.world}", not "${SKY}"`);
  if (report.size !== size) out.push(`the report is of the size "${report.size}", not "${size}"`);
  if (report.only !== 'late') out.push('the report is not of the late steps alone (E2E_WORLD_ONLY=late)');
  if (!report.online) out.push('the late steps were played offline: the part plays them online');
  const ran = report.late ?? [];
  for (const k of LATE_STEPS) if (!ran.includes(k)) out.push(`the late step "${k}" was not played`);
  const seasons = ran.filter((k) => k.startsWith('season:'));
  if (seasons.length) out.push(`the late steps played ${seasons.join(', ')}: the seasons have parts of their own (E2E_WORLD_SEASONS=apart)`);
  return out;
}

/**
 * What is wrong with the report of the walkthrough (`report`: the parsed E2E_WORLD_OUT, null - none): [] when it came to
 * its end, online, every kind done, both rays of the world in its description, the four secrets found, every task of
 * the world played and recorded as it must be, its description checked against the numbers of the template.
 */
export function passProblems(report, size = 'mobile') {
  const out = worldPassProblems(report, { world: SKY, kinds: PASS_KINDS, parts: PARTS_IN_WORLD, secrets: SECRETS, skills: WORLD_SKILLS }, size);
  const want = readNeed(NEED).label;
  if (report && report.need !== want) out.push(`its description was checked against ${report.need ?? 'nothing the report shows'}, not ${want}`);
  // its late steps are left to the part "sky-late": none of them played here (a step that comes back would cost its time twice)
  if (report && report.skipped !== 'late') out.push('the walkthrough did not leave its late steps to the part "sky-late" (E2E_WORLD_SKIP=late)');
  const twice = (report?.late ?? []).filter((k) => LATE_STEPS.includes(k) || k.startsWith('season:'));
  if (twice.length) out.push(`the walkthrough played the late steps ${twice.join(', ')}: they are the part "sky-late"'s`);
  return out;
}
