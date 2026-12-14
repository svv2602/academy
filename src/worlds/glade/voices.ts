/**
 * Who speaks with which voice on «Моя галявина» (VOICE-10): the cat, and mum and dad at home (the parents' plan of
 * 2026-12-14, ./family.ts). No value import here: tools/sync_phrases.mjs loads this file in Node.
 */
export const voices = {
  id: 'glade',
  narrator: 'cat',
  cast: {
    cat: { emoji: '🐱', voice: 'Puck' },     // the cat-narrator
    mom: { emoji: '👩', voice: 'Callirrhoe' },  // the customer's choice of 2026-12-14
    dad: { emoji: '👨', voice: 'Umbriel' },     // the customer's choice of 2026-12-14
  },
  /** Mum's and dad's own lines (`mom_*`, `dad_*` of ./strings.ts) are theirs alone: no clip of the cat for them. */
  voiced: ['own'] as string[],
  only: ['own'] as string[],
} as const satisfies {
  id: string; narrator: string; cast: Record<string, { emoji: string; voice: string }>; voiced: readonly string[]; only?: readonly string[];
};
