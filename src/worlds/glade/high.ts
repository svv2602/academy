import type { CollectDef } from '../../game/collections';

/**
 * The finds of «Моя галявина»: none on the ground (a place of her own grows what she plants), only the three rainbow
 * drops up high (src/game/collections.ts HIGH_LOW, HIGH_TOP; the customer's words of 2026-12-07 21:58), reached in flight
 * on any bought wings: over the meadow, clear of the plot, the wicket and the way between them (./layout.ts `kept`),
 * inside the ring of trees. Data only: the registry reads it before the place's code (./meta.ts).
 */
export const GLADE_COLLECT: CollectDef = {
  items: [
    { kind: 'rainbow', way: 'fly', x: -12, z: 4, y: 5.3 },
    { kind: 'rainbow', way: 'fly', x: 12.5, z: 1, y: 5.6 },
    // moved from (-3; -16.5) on 2026-12-09: the second plot (./layout.ts PLOT_NORTH) is under it now
    { kind: 'rainbow', way: 'fly', x: -9.5, z: -14.5, y: 7.2 },
  ],
};
