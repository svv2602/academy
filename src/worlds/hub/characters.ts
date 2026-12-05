/**
 * The hub's speakers other than the cat (./voices.ts): each world's first at the final chapter, who says its world's
 * thanks (./final.ts RESIDENTS, `thanks`). Not characters with chains: the hub has none (`characters: []` of its WorldDef);
 * this list is what src/worlds/voices.test.ts holds the table of voices to - every speaker in it with its emoji and lines.
 */
export const FRIENDS: readonly { id: string; emoji: string }[] = [
  { id: 'hub_queen', emoji: '👑' }, { id: 'hub_mudrena', emoji: '🦉' }, { id: 'hub_bulk', emoji: '🐉' },
  { id: 'hub_tyanuchka', emoji: '🍬' }, { id: 'hub_lazur', emoji: '☁️' },
];
