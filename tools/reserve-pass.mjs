// The walkthrough of «Заповідник» as the published world will be played, the part "reserve" of tools/worlds.mjs once it
// is published (docs/worlds/world-6.md, piece 10): its environment and the check of its report. The world's own lists
// (its kinds, its feathers in the world, the limit) are the grey build's (tools/reserve-grey.mjs), one list for both;
// what differs is the need - the numbers of the world template, not a grey build's lesser ones (WORLD-12) - and that its
// tasks in the world are held to their skills. Both conditions of publishing are held as in the grey build: the days
// walked by the day's lever (tools/world-pass.mjs step 4f) and the way in from «Моя галявина» (step 4g).
import { LATE_LINES, LATE_STEPS, PARTS_IN_WORLD, PASS_KINDS, PASS_TIMEOUT_MS, RESERVE, daysProblems, entryProblems, heardProblems, skippedProblems } from './reserve-grey.mjs';
import { readNeed, worldPassProblems } from './world-pass.mjs';

export { LATE_LINES, LATE_STEPS, PARTS_IN_WORLD, PASS_KINDS, PASS_TIMEOUT_MS, RESERVE };
/** What its description must hold once published: the numbers of the world template (docs/13-worlds.md). */
export const NEED = 'template';
/**
 * The secrets of the reserve the pass must find (piece 8 of docs/worlds/world-6.md): src/worlds/reserve/secrets.ts
 * RESERVE_SECRETS, the same ids as the world's meta.ts.
 */
export const SECRETS = ['reserve_chest', 'aurora', 'nest_cam', 'oasis_mirage'];
/**
 * The tasks played in the reserve ("<character> <step>") and the skill each records (src/worlds/reserve/index.ts
 * LATER_IN_WORLD): Burmylo's tracks - «Класифікація», Leleka's scales - the measures, Babtsia Povilna's feeding clock -
 * «Час» (its last task; the two before it are met as "povilna 0 feeding <n>"), Kovzanchyk's rink - none (WorldDef.noSkill).
 */
export const WORLD_SKILLS = { 'burmylo 1': 'classify', 'leleka 0': 'measure', 'povilna 0': 'time', 'kovzanchyk 0': null };

/** The limit of the walkthrough: E2E_RUN_TIMEOUT_MS when it is set (a run asks its own), PASS_TIMEOUT_MS else. */
export function passTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : PASS_TIMEOUT_MS;
}

/** The environment of tools/shot.mjs for the walkthrough in the phone size, with the voice, its report written to `out`. */
export function passEnv(base, out) {
  return { ...base, E2E_WORLD: RESERVE, E2E_WORLD_NEED: NEED, E2E_WORLD_OUT: out, E2E_ONLY: '', E2E_MUTE: '0', E2E_WORLD_ONLY: '', E2E_WORLD_SKIP: 'late' };
}

/** The limit of the late steps (the part "reserve-late"): E2E_RUN_TIMEOUT_MS when it is set, else 25 min (some 7 on a fast runner). */
export const LATE_TIMEOUT_MS = 25 * 60000;
export function lateTimeoutMs(env) {
  return env.E2E_RUN_TIMEOUT_MS ? Number(env.E2E_RUN_TIMEOUT_MS) : LATE_TIMEOUT_MS;
}

/** The environment of tools/shot.mjs for the late steps: the save of the world done (tools/e2e-saves.mjs WORLD_DONE). */
export function lateEnv(base, out) {
  return { ...passEnv(base, out), E2E_WORLD_ONLY: 'late', E2E_WORLD_SKIP: '' };
}

/**
 * What is wrong with the report of the late steps: [] when it came to its end online, played every one of LATE_STEPS,
 * walked the days and the way in as they must be and heard the lines only these steps bring (LATE_LINES).
 */
export function lateProblems(report, size = 'mobile') {
  if (!report) return ['no report: the pass ended before its late steps were played'];
  const out = [];
  if (report.world !== RESERVE) out.push(`the report is of the world "${report.world}", not "${RESERVE}"`);
  if (report.size !== size) out.push(`the report is of the size "${report.size}", not "${size}"`);
  if (report.only !== 'late') out.push('the report is not of the late steps alone (E2E_WORLD_ONLY=late)');
  if (!report.online) out.push('the late steps were played offline: the part plays them online');
  const ran = report.late ?? [];
  for (const k of LATE_STEPS) if (!ran.includes(k)) out.push(`the late step "${k}" was not played`);
  out.push(...daysProblems(report.check?.days), ...entryProblems(report.check?.entry), ...heardProblems(report.heard, LATE_LINES));
  return out;
}

/**
 * What is wrong with the report of the walkthrough (`report`: the parsed E2E_WORLD_OUT, null - none): [] when it came to
 * its end, online, every kind done, both feathers of the world in its description, every task of the world played and
 * recorded as it must be, the days walked and the way in from the glade, its description checked against the numbers
 * of the template.
 */
export function passProblems(report, size = 'mobile') {
  const out = worldPassProblems(report, { world: RESERVE, kinds: PASS_KINDS, parts: PARTS_IN_WORLD, secrets: SECRETS, skills: WORLD_SKILLS }, size);
  if (!report) return out;
  const want = readNeed(NEED).label;
  if (report.need !== want) out.push(`its description was checked against ${report.need ?? 'nothing the report shows'}, not ${want}`);
  out.push(...skippedProblems(report), ...heardProblems(report.heard));
  return out;
}
