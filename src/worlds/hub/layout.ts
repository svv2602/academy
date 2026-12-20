/**
 * The map of the hub (docs/worlds/hub.md, WORLD-01; the grey build of WORLD-12): one glade of about 40 x 40 m, the
 * Great Tree in its middle, five portal arches round it - one per world, in the order of the shelf (WorldDef.shelf) -
 * and a ring of trees and rocks that closes the edge (WORLD-10). Metres; the ground is flat.
 */

/** m: the radius of the glade a walker stays in; the closing ring stands just outside it. */
export const RADIUS = 20;
/** The Great Tree: the middle of its trunk, the radius and height of the trunk, the height of its crown. */
export const TREE = { x: 0, z: 0, r: 2.2, h: 13, crown: 15 };
/** m from the middle: where the arches stand. */
export const PORTAL_R = 12.5;

/** One arch per place of the shelf (0: the first world, the Fairy Kingdom - to the south, the side of arrival). */
export interface PortalPlace { shelf: number; x: number; z: number; /** the way it faces: out of the middle */ facing: number; colour: string; icon: string; veil: Veil }
/** How its veil is mixed: how much of the white of its swirl it takes and how thick it hangs (1, 1 - the pale veil). */
export interface Veil { white: number; thick: number }
// pale veils let the green behind them through and turned both pinks cream: they hang thicker, the raspberry unwhitened
const PALE: Veil = { white: 1, thick: 1 };
const VEILS: Veil[] = [{ white: 0.6, thick: 1.35 }, PALE, PALE, { white: 0.3, thick: 1.6 }, PALE];
// the fairies' arch is pink, as the prologue and the book tell it, the Sweet Land's raspberry (the customer 2026-12-14)
const COLOURS = ['#ff86c8', '#6ee7a8', '#5cc8d8', '#c80f52', '#ffd95e'];   // the crystal, the forest, the sea, the sweets, the sky
const ICONS = ['💎', '💚', '🦪', '♦️', '🌟'];                                // as the places of the shelf (src/ui/book.ts)
export const PORTALS: readonly PortalPlace[] = COLOURS.map((colour, shelf) => {
  const a = (shelf / 5) * Math.PI * 2;   // 0: +z, the south of the glade
  return { shelf, x: Math.sin(a) * PORTAL_R, z: Math.cos(a) * PORTAL_R, facing: a, colour, icon: ICONS[shelf], veil: VEILS[shelf] };
});

/**
 * m inside an arch where she stands arriving from its world, toward the tree: the camera behind her stands on the
 * glade already, the arch behind it - from outside the arch its stones (H) filled half the frame.
 */
export const ARRIVE_IN = 6;
/** The five nests on the trunk: heights over the ground, round the trunk as the arches are. */
export const NESTS = PORTALS.map((p, i) => ({ shelf: p.shelf, a: p.facing, y: 4.2 + i * 1.6 }));

/** Where she stands arriving through the arch of the place `shelf`: inside it, facing the tree. */
export function arrivalAt(shelf: number): { x: number; z: number; facing: number } {
  const p = PORTALS[shelf], d = PORTAL_R - ARRIVE_IN;
  return { x: Math.sin(p.facing) * d, z: Math.cos(p.facing) * d, facing: p.facing + Math.PI };
}

/** The radius of the trunk at the height `y` (it narrows upward). */
export const trunkR = (y: number) => TREE.r * (1.3 - 0.5 * Math.min(1, Math.max(0, y / TREE.h)));

/**
 * The wicket of «Моя галявина» (WORLD-29): at the edge of the glade (the customer 2026-12-14: «Дальше от Дерева»), just
 * past the arches' circle, half way round between the arches of the sweets and the sky (the customer: «на одинаковом
 * расстоянии между двумя арками»), facing out from the trunk. She arrives back from the glade in front
 * of it, facing the Tree.
 */
const WICKET_A = ((3 + 4) / 2 / 5) * Math.PI * 2, WICKET_D = 14;
export const WICKET = { x: Math.sin(WICKET_A) * WICKET_D, z: Math.cos(WICKET_A) * WICKET_D, facing: WICKET_A, world: 'glade' } as const;
export const WICKET_ARRIVAL = { x: Math.sin(WICKET_A) * (WICKET_D - 1.6), z: Math.cos(WICKET_A) * (WICKET_D - 1.6), facing: WICKET_A + Math.PI };

/**
 * The wicket of «Заповідник» (the customer 2026-12-20, the way to the reserve from the hub as well as through «Моя
 * галявина»): at the edge of the glade as the glade's wicket is, half way round between the arches of the sea and the
 * sweets, past the garden's row, facing out from the trunk. It stands once the registry lists the reserve and the Sky
 * Islands are done (as the glade's wicket to it, src/worlds/glade/layout.ts reserveWicketStands); she arrives back
 * from the reserve in front of it, facing the Tree.
 */
const RESERVE_A = ((2 + 3) / 2 / 5) * Math.PI * 2;
export const RESERVE_WAY = { x: Math.sin(RESERVE_A) * WICKET_D, z: Math.cos(RESERVE_A) * WICKET_D, facing: RESERVE_A, world: 'reserve' } as const;
export const RESERVE_WAY_ARRIVAL = { x: Math.sin(RESERVE_A) * (WICKET_D - 1.6), z: Math.cos(RESERVE_A) * (WICKET_D - 1.6), facing: RESERVE_A + Math.PI };
/** Whether the hub's wicket of the reserve stands: the registry lists the reserve and the Sky Islands are done. */
export const reserveWayStands = (listed: boolean, skyDone: boolean): boolean => listed && skyDone;
