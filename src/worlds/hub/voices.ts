/**
 * The hub's table "character - voice" (VOICE-10; src/worlds/fairy/voices.ts tells the rules): the cat tells everything
 * as ever; at the final chapter at the Tree (WORLD-06, ./final-play.ts) each world's first says its world's thanks in
 * its own voice - the voice it has in its world (the queen, Mudrena, Bulk, Tyanuchka, Lazur: four voices, no two in a row
 * the same - the lead's decision of 2026-12-05, in place of the plan's Khvylia and Pastila, who are Lazur's voice). Their lines are the hub's
 * `hub_<who>_thanks` (./strings.ts): so the speakers of this table are named `hub_<who>`, and their own lines are those
 * keys (`'own'`), said by them only (`only`) - no clip of the cat for them.
 */
export const voices = {
  id: 'hub',
  narrator: 'cat',
  cast: {
    cat: { emoji: '🐱', voice: 'Puck' },
    hub_queen: { emoji: '👑', voice: 'Sulafat' },
    hub_mudrena: { emoji: '🦉', voice: 'Charon' },
    hub_bulk: { emoji: '🐉', voice: 'Leda' },
    hub_tyanuchka: { emoji: '🍬', voice: 'Orus' },
    hub_lazur: { emoji: '☁️', voice: 'Sulafat' },
  },
  voiced: ['own'] as string[],
  only: ['own'] as string[],
};
