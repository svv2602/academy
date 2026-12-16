/** Where things are in «Моя галявина» (./index.ts): the meadow, the plot, the wicket, where she arrives. No three.js here. */

/** m: the radius of the meadow a walker keeps inside (flat ground: the hills start past it, ./look.ts HILLS_FROM). */
export const RADIUS = 22;
/** The plot (PLAY-64): 8×8 cells of a metre, its middle here; the ground under it is flat (heights of the building). */
export const PLOT = { x: 0, z: -5, w: 8, d: 8 } as const;
/**
 * The second plot (the customer's «Расширение», 2026-12-09: a house and a garden side by side, she walks between them):
 * 8×8 more right behind the first, its middle here - a plot of its own (`worlds.glade.north`), built and stored by itself;
 * east of the first the guests' places stand (./visitor-rules.ts HOMES).
 */
export const PLOT_NORTH = { x: 0, z: -13, w: 8, d: 8 } as const;
/** Both plots. */
export const PLOTS = [PLOT, PLOT_NORTH] as const;
/** The wicket home: she arrives in front of it, facing the plot; its action button takes her back to the hub. */
export const WICKET = { x: 0, z: 9, to: 'hub' } as const;
export const SPAWN = { x: 0, z: 6.5 };
/**
 * The wicket to «Заповідник» (world 6, docs/worlds/world-6.md «Вход»): behind the second plot, north; there only when
 * the registry lists the reserve (its grey build, `--mode grey`), open once the Sky Islands are done. She comes back
 * from the reserve in front of it, facing the plots.
 */
export const RESERVE_WICKET = { x: 0, z: -19.5, to: 'reserve' } as const;
/**
 * Whether the wicket to the reserve stands in the yard at all: the registry lists the reserve and the Sky Islands are done. Before
 * that it leads nowhere, and a child who walked into it a few times and saw nothing would not go to it later (the customer
 * 2026-12-16: «пока скрыл»): there is no gate - the place is bare, the fence (the world's edge) whole.
 */
export const reserveWicketStands = (listed: boolean, skyDone: boolean): boolean => listed && skyDone;
export const FROM_RESERVE = { x: RESERVE_WICKET.x, z: RESERVE_WICKET.z + 2.5, facing: 0 };
/**
 * The house of her family (the customer 2026-12-14: «Дом семьи рядом»; ./family-house.ts): west of the second plot, off
 * the cells, the wicket and the way, between the ways the guests of that side come in (./visitors.ts) and clear of the
 * pets' places (./family-house.test.ts). `facing` - its door, towards the plots and where she arrives; `r` m - its yard.
 */
export const FAMILY_HOUSE = { x: -11, z: -8.6, facing: 0.85, r: 3 } as const;
/** Inside either plot, with a margin `m` (m): no grass grows there, and the cells stay flat. */
export const onPlot = (x: number, z: number, m = 0) => PLOTS.some((p) => Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m);
/** Kept clear of anything tall that grows (with a margin `m`): the plot, the wicket and the way from it to the plot. */
export const kept = (x: number, z: number, m = 0) => onPlot(x, z, m) || Math.hypot(x - WICKET.x, z - WICKET.z) < 2.2 + m
  || (Math.abs(x - PLOT.x) < 1.2 + m && z > PLOT.z && z < WICKET.z + m)
  || Math.hypot(x - RESERVE_WICKET.x, z - RESERVE_WICKET.z) < 2.2 + m
  || Math.hypot(x - FAMILY_HOUSE.x, z - FAMILY_HOUSE.z) < FAMILY_HOUSE.r + m;
