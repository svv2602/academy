/** Where things are in «Моя галявина» (./index.ts): the meadow, the plot, the wicket, where she arrives. No three.js here. */

/** m: the radius of the meadow a walker keeps inside (flat ground: the hills start past it, ./look.ts HILLS_FROM). */
export const RADIUS = 22;
/** The plot (PLAY-64): 8×8 cells of a metre, its middle here; the ground under it is flat (heights of the building). */
export const PLOT = { x: 0, z: -5, w: 8, d: 8 } as const;
/** The wicket home: she arrives in front of it, facing the plot; its action button takes her back to the hub. */
export const WICKET = { x: 0, z: 9, to: 'hub' } as const;
export const SPAWN = { x: 0, z: 6.5 };
/** Inside the plot, with a margin `m` (m): no grass grows there, and the cells stay flat. */
export const onPlot = (x: number, z: number, m = 0) => Math.abs(x - PLOT.x) < PLOT.w / 2 + m && Math.abs(z - PLOT.z) < PLOT.d / 2 + m;
/** Kept clear of anything tall that grows (with a margin `m`): the plot, the wicket and the way from it to the plot. */
export const kept = (x: number, z: number, m = 0) => onPlot(x, z, m) || Math.hypot(x - WICKET.x, z - WICKET.z) < 2.2 + m
  || (Math.abs(x - PLOT.x) < 1.2 + m && z > PLOT.z && z < WICKET.z + m);
