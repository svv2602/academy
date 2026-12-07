/**
 * The plot of «Моя галявина» as the tasks of her own plot see it (the customer's «да, делаем 2…» of 2026-12-07: the
 * numbers of a task are her beds, seeds, crops, guests and pets, and the right answer changes the glade). Not the garden
 * by the Tree (./garden.ts). The place puts its handler here while she is there (src/worlds/glade/); the game reads it
 * through `plotOf` and never imports the world. Away from the glade there is none, and no task of the plot is offered.
 *
 * A change only adds: `plant` - the cat plants empty beds with seeds of his own (hers are not spent); `seeds` - seeds into
 * her hands; `treat` - the guests and pets eat a treat of the cat's, glad, nothing written. The steps of the beds still
 * come by the days only.
 */
import type { Game } from './context';
import type { Plant } from './build/plants';

export type PlotChange = 'plant' | 'seeds' | 'treat';

export interface GladePlace {
  /**
   * Makes the change on the glade: `n` beds planted with `o.plant`, `n` seeds of `o.plant` given, or a treat for `o.who`
   * (ids of guests and pets, or all of them). Returns how many were done in fact (planted, given, treated).
   */
  reward(kind: PlotChange, n: number, o?: { plant?: Plant; who?: readonly string[] | 'all' }): { done: number };
  /** The pets of the worlds living on the glade now: those found, but the one that walks after her. */
  pets(): string[];
}

const placed = new WeakMap<Game, GladePlace>();
/** The place puts its handler as she comes, and takes it away (null) as she leaves. */
export function setPlot(g: Game, p: GladePlace | null): void {
  if (p) placed.set(g, p); else placed.delete(g);
}
/** The handler of the glade while she is there; none elsewhere. */
export const plotOf = (g: Game): GladePlace | undefined => placed.get(g);
