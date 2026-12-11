/**
 * Who speaks with which voice in «Заповідник» (VOICE-10, docs/worlds/world-6-lines.md, the texts the customer took on
 * 2026-12-11): voices of the whole game, no new one. The ids and emojis are those of ./index.ts FRIENDS. Burmylo and
 * Baba Povilna share the wise elder's voice, Shustriachka and Kovzanchyk the quick child's, as the sky's elders and
 * children do: their words tell them apart.
 *
 * No value import here: tools/sync_phrases.mjs loads this file in Node, like the world's strings.ts.
 */
export const voices = {
  id: 'reserve',
  narrator: 'cat',
  cast: {
    cat: { emoji: '🐱', voice: 'Puck' },             // the cat-narrator
    burmylo: { emoji: '🦡', voice: 'Charon' },       // the badger keeper: wise elder
    leleka: { emoji: '🪶', voice: 'Sulafat' },       // the stork doctor: kind grown-up
    shustriachka: { emoji: '🐿️', voice: 'Leda' },   // the steppe souslik: childlike, quick
    povilna: { emoji: '🐢', voice: 'Charon' },       // the desert tortoise: wise elder
    kovzanchyk: { emoji: '🐧', voice: 'Leda' },      // the penguin chick: childlike, quick
  },
  /** What the residents say in their own voice: their own lines only (`<id>_*` of ./strings.ts), as on the Sky Islands. */
  voiced: ['own'] as string[],
  /** Their own lines are never the cat's: no clip of the narrator for them. */
  only: ['own'] as string[],
} as const satisfies {
  id: string; narrator: string; cast: Record<string, { emoji: string; voice: string }>; voiced: readonly string[]; only?: readonly string[];
};
