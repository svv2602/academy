import type { Game } from '../../game/context';
import type { Plant } from '../../game/build/plants';
import { giveSeed, seedsOf } from '../../game/gifts';
import type { GladePlace, PlotChange } from '../../game/glade-plot';
import { cropsOf } from './harvest';
import type { GladePets } from './pets-here';
import type { GladePlot } from './plot';
import type { PetFeed } from './pet-feed';
import type { Visitors } from './visitors';
import type { Vushko } from './vushko';

/**
 * What the right answer of a task of her plot does on «Моя галявина» (the customer's «да, делаем 2…», 2026-12-07; the
 * tasks are src/game/tasks/garden-jobs.ts, the seam src/game/glade-plot.ts): it only adds. `plant` - the cat plants empty
 * beds with seeds of his own (hers are not taken), sprouts of today; `seeds` - seeds into her hands; `treat` - the guests
 * and pets named (or all) eat a treat of the cat's from their bowls and are glad, nothing written. The steps of the beds
 * still come by the days only. The place puts it into the game as she comes (./index.ts `setPlot`) and takes it as she leaves.
 */
export interface GardenLevers {
  /** The plot as the tasks read it: beds standing and planted, seeds in her hands, the store, the guests and pets here. */
  state(): { beds: number; planted: number; empty: number; seeds: Record<string, number>; crops: Record<string, number>; guests: string[]; pets: string[] };
  /** The last change made: its kind, how many were asked, how many done. */
  last(): { kind: PlotChange; n: number; plant?: Plant; who?: readonly string[] | 'all'; done: number } | null;
  /**
   * The walkthrough's plot (?debug only): `beds` beds at the plot's front, the first `planted` with a carrot of today,
   * `seeds` carrot seeds in her hands, no guests. Written to the save; the guests leave with the next load of the page.
   */
  set(o: { beds: number; planted: number; seeds: number }): void;
  /** The change itself, as a right answer makes it (`GladePlace.reward`). */
  reward: GladePlace['reward'];
}

export function createGardenPlace(g: Game, plot: GladePlot, visitors: Visitors, pets: GladePets, petFeed: PetFeed, rabbit: Vushko['asks'] = () => null): { place: GladePlace; levers: GardenLevers } {
  const ws = g.ws as unknown as Record<string, unknown>;
  let last: ReturnType<GardenLevers['last']> = null;
  const place: GladePlace = {
    reward(kind, n, o = {}) {
      const count = Math.max(0, Math.floor(n));
      let done = 0;
      if (kind === 'plant') done = plot.catPlant(count, o.plant ?? 'carrot');
      else if (kind === 'seeds') {
        for (let i = 0; i < count; i++) giveSeed(g.save, o.plant ?? 'carrot');
        done = count;
        if (done) g.persist();
      } else {
        const who = o.who ?? 'all';
        done = visitors.treat(who) + petFeed.treat(who);
      }
      last = { kind, n: count, plant: o.plant, who: o.who, done };
      return { done };
    },
    pets: () => pets.levers.list().map((p) => p.id),
    rabbit,
  };
  const levers: GardenLevers = {
    state: () => {
      const b = plot.beds();
      return { beds: b.all, planted: b.planted, empty: b.all - b.planted, seeds: { ...seedsOf(g.save) } as Record<string, number>,
        crops: { ...cropsOf(ws) } as Record<string, number>, guests: visitors.ids(), pets: place.pets() };
    },
    last: () => last,
    set({ beds, planted, seeds }) {
      plot.setBeds(beds, planted);
      if (seeds > 0) g.save.seeds = { carrot: seeds }; else delete g.save.seeds;
      ws.guests = [];
      g.persist();
    },
    reward: (kind, n, o) => place.reward(kind, n, o),
  };
  return { place, levers };
}
