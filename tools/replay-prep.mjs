// The replay of a finished chain made sure for a check of the walkthrough (LEARN-42). A replay plays a weak skill in turn
// (src/game/planner.ts `weakest`): not the skill of the task just before, nor the one the place replayed last; a weak
// one by its last answers; none weak - the one played longest ago; of steps alike one draw of the rng. A check that
// meets a character again and waits for one skill's game gets it from the save, not from chance: 2026-12-06 the gate
// of the rule went red where a check had waited for the fox's patterns as the rule of before gave them, and one of them
// had passed on a Mac by the draw alone.

/**
 * To be run in the page (`page.evaluate(prepareReplay, { place, weak, strong, before, types })`): the skill `weak` weak by its
 * last answers (2 of 5 right at the first try), each skill of `strong` strong (4 of 4), a task of the skill `before` the
 * last of the ring of the last skills (no skill of the place's steps), and no last replay of `place` - the place's next
 * replay is a step of `weak`, whatever the seed. Its own answers only stand in for the ones read: the counters of the
 * skills are the check's own. `types` - the type of task each answer of a skill is of (the skill's own name if not
 * given): the parents' report names the types with wrong answers, and a type of no task would have no name there.
 */
/** The types of the fox's games by their skills (src/worlds/fairy/quests.ts: pattern, odd, pairs). */
export const FOX_TYPES = { pattern: 'pattern', classify: 'odd', memory: 'pairs' };

export function prepareReplay({ place, weak, strong = [], before, types = {}, other }) {
  const s = window.__game.save, answers = (k, oks) => oks.map((ok) => ({ t: types[k] ?? k, ok, d: '2026-12-06' }));
  s.answers = { ...(s.answers ?? {}), [weak]: answers(weak, [0, 1, 0, 1, 0]) };
  for (const k of strong) s.answers[k] = answers(k, [1, 1, 1, 1]);
  (s.recentSkills ??= []).push(before);
  // `other`: a subject not of `weak`, put last in the ring of the subjects played (save.recent): the replay then turns to
  // the subject of `weak` (src/s2/subjects.ts `pickSubject`). A game played in the world enters no ring: after one the
  // ring's last may be the very subject of `weak` (the deer: a story, then the sorting in the world, then "compose")
  if (other) (s.recent ??= []).push(other);
  if (s.replayed) delete s.replayed[place];
  // «А ще одну?» (item 1 of 2026-12-11): the game again is asked for - the next card answered «Так!» by itself
  window.__game.more?.yes();
}
