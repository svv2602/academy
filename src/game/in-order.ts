/**
 * The characters of a world one at a time (WorldDef.inOrder; the customer's words of 2026-12-14: in the first world
 * only the first friend at first, then the others, «Строго по одному»). In a game that goes in order - the first k
 * characters have finished their chains and no other has begun - those k stay, and of the rest only the next one,
 * the (k+1)-th, is in the world; once its chain is done the next appears (none waiting for its turn is seen). A save that went another way (a game played before the rule: someone
 * out of turn has begun or finished) keeps every character, as before. Every chain done: all of them.
 */
export interface OrderedCharacter { readonly id: string; readonly steps: readonly unknown[] }

/** The ids of the characters in the world now, in their order, by the steps done (`ws.quests`). */
export function shownCharacters(order: readonly OrderedCharacter[], quests: Readonly<Record<string, number>>): string[] {
  const done = (c: OrderedCharacter) => (quests[c.id] ?? 0) >= c.steps.length;
  const k = order.findIndex((c) => !done(c));
  if (k < 0) return order.map((c) => c.id);
  const inOrder = order.every((c, i) => (i < k ? done(c) : i === k || (quests[c.id] ?? 0) === 0));
  return (inOrder ? order.slice(0, k + 1) : order).map((c) => c.id);
}

/** The ids of the characters of `world` in it now: its own rule when it goes in order (WorldDef.inOrder), else all. */
export function charactersHere(world: { readonly inOrder?: boolean; readonly characters: readonly OrderedCharacter[] },
  quests: Readonly<Record<string, number>>): string[] {
  return world.inOrder ? shownCharacters(world.characters, quests) : world.characters.map((c) => c.id);
}
