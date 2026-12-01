import type { Trades } from '../../game/trade';

/**
 * The asks of the sea's characters (PLAY-28, src/game/trade.ts; the customer's word of 2026-11-23): each two of the sea's
 * own finds (./collect.ts: spiral shells and coral twigs) - for stars or a thing the shop has not - and one "far" ask,
 * finds of another open world: the forest's (open whenever the sea is), the Fairy Kingdom's or the golden feather of the
 * Great Tree. The things: Khvylia's shell tiara for her; Bulk's coral necklace for Bulchik, his little brother, asked only once
 * Bulchik is found (src/game/trade.ts `petOpen`). A thing is given once: after that its ask is not made.
 * Pantsyr also trades three shells for a coral twig (PLAY-41), said with the shared `trade_rare`.
 * The lines: `<id>_trade_ask`, `<id>_trade_far`, `<id>_trade_thanks` in ./strings.ts, said in the character's voice.
 */
export const TRADES: Trades = {
  khvylia: [
    { id: 'tiara', need: { shell: 3 }, gives: { item: 'shell_tiara' } },
    { id: 'song', need: { shell: 2, coral: 2 }, gives: 'stars' },
    { id: 'far', need: { treefeather: 1 }, gives: 'stars', far: true },
  ],
  bulk: [
    { id: 'reef', need: { coral: 3 }, gives: { item: 'bulchik_coral_necklace' } },
    { id: 'shells', need: { shell: 3 }, gives: 'stars' },
    { id: 'far', need: { cone: 2 }, gives: 'stars', far: true },
  ],
  pantsyr: [
    { id: 'hundred', need: { coral: 4 }, gives: 'stars' },
    { id: 'shelf', need: { coral: 2, shell: 1 }, gives: 'stars' },
    { id: 'far', need: { berry: 2 }, gives: 'stars', far: true },
    // three common finds for a rare one (PLAY-41): shells for a coral twig of the old turtle's reef
    { id: 'rare', need: { shell: 3 }, gives: { find: 'coral' } },
  ],
  kleshnya: [
    { id: 'soup', need: { shell: 4 }, gives: 'stars' },
    { id: 'pot', need: { shell: 2, coral: 2 }, gives: 'stars' },
    { id: 'far', need: { mushroom: 2 }, gives: 'stars', far: true },
  ],
  iskorka: [
    // its favourite: a sea grape of the garden by the Tree, for the sea-berry wand (part C3 of the cauldron)
    { id: 'seaberry', need: { seaberry: 1 }, gives: { item: 'wand_seaberry' }, fruit: true },
    { id: 'glow', need: { coral: 3 }, gives: 'stars' },
    { id: 'shine', need: { shell: 2, coral: 1 }, gives: 'stars' },
    { id: 'far', need: { butterfly: 1 }, gives: 'stars', far: true },
  ],
};
