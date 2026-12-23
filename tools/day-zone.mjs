/**
 * A walkthrough must not cross midnight: a save is made with today's day (e2e-saves.mjs), and the game reads the day
 * anew - after midnight the first morning is over, a sapling has grown, and a check fails that nothing broke. Near its
 * local midnight a run moves to a time zone where it is noon: TZ is read by Node, by its children and by Chrome alike.
 * One zone for the whole run: the process that decides marks the environment, its children and reloads keep it.
 */

/** A run that begins this near to midnight, or nearer, is moved: longer than the longest run on one machine. */
export const DAY_MARGIN_MIN = 6 * 60;

/** The zone to run in (null: as it is - midnight is far, a zone is given, decided before, or a phone keeps its own). */
export function dayZone(now = new Date(), env = process.env) {
  if (env.TZ || env.E2E_DAY || env.E2E_PHONE) return null;
  if (24 * 60 - (now.getHours() * 60 + now.getMinutes()) > DAY_MARGIN_MIN) return null;
  const ahead = 12 - now.getUTCHours();   // the zone where this hour is noon; the sign in an Etc name is the reverse
  return ahead === 0 ? 'Etc/GMT' : `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
}

/** Called once at the start of a run (tools/e2e.mjs, shot.mjs, worlds.mjs). */
export function keepOneDay(env = process.env, log = console.log) {
  const zone = dayZone(new Date(), env);
  env.E2E_DAY = '1';
  if (!zone) return;
  env.TZ = zone;
  log(`day: midnight is near - the run is in ${zone}, where it is noon`);
}
