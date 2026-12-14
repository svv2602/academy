import * as THREE from 'three';
import type { Game } from '../../game/context';
import type { Spot } from '../../game/player';
import { grantEarned, putCloset, takeNews } from '../../game/wardrobe';
import { openShop, openTable, type TableLines } from '../../ui/shop';
import type { GladeWords } from './words';

/**
 * Her wardrobe at home (step 1в of the wardrobe, the plan the customer took 2026-12-10: «Шкаф дома + примерочная»): a
 * piece of the plot (`closet`, src/game/build/pieces.ts). At one standing on either plot the action button
 * «Переодягтися» opens the wardrobe - the shop's screen with only the dress, the shoes and the hair (`openShop(true)`).
 *
 * Things come into it (src/game/wardrobe.ts `earned`): the first wardrobe put up takes what her progress earned before
 * it without a word (the lead 2026-12-10); her first time at it the cat says `glade_closet_hello` («…Тут сукні й
 * черевички.»); a thing that comes later is news, told here once she is back on the glade - one word for all of it, of
 * a dress if a dress came (`glade_closet_dress`), else of the shoes (`glade_closet_shoes`).
 */

/** m: «Переодягтися» shows with her this near a wardrobe's middle. */
export const CLOSET_REACH = 1.5;

/** The cat's words at her dressing table (step 2 of the wardrobe; the lines the customer took 2026-12-14). */
export const TABLE_LINES: TableLines = {
  rose: 'glade_scent_rose', berry: 'glade_scent_berry', sea: 'glade_scent_sea', candy: 'glade_scent_candy', wash: 'glade_washed',
};

export interface Closet {
  readonly spot: Spot;
  /** «Причепуритися» at her dressing table. */
  readonly table: Spot;
  /** A piece put on a plot: the first wardrobe takes what was earned before it, quietly. */
  placed(kind: string): void;
  /** On the glade, at its start and after a crop: gives what is earned, tells the news. */
  tell(): void;
  /** The walkthrough's levers (`__game.closet`, ?debug only). */
  readonly levers: { closets(): number[][]; open(): void; vanities(): number[][]; openTable(): void };
}

export function createCloset(g: Game, words: GladeWords, closets: () => THREE.Vector3[], vanities: () => THREE.Vector3[]): Closet {
  const spotAt = new THREE.Vector3();
  const tell = () => {
    if (grantEarned(g.save).length) g.persist();
    // the news is told after her first time at the wardrobe (that word says what lies in it); before it - kept quiet
    const news = takeNews(g.save);
    if (!news) return;
    g.persist();
    if (words.said('glade_closet_hello')) g.speech.later(news === 'dress' ? 'glade_closet_dress' : 'glade_closet_shoes', 1500, { life: Infinity });
  };
  /** A spot at the nearest of a kind of furniture: it moves to the one she stands by. */
  const spotBy = (at: THREE.Vector3, all: () => THREE.Vector3[], label: Spot['label'], run: () => void, near: () => void = () => {}): Spot => ({
    pos: at, r: CLOSET_REACH, label,
    on: () => {
      const p = g.hero.root.position;
      let best = CLOSET_REACH, found = false;
      for (const c of all()) {
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < best) { best = d; found = true; at.set(c.x, 0, c.z); }
      }
      if (found) near();
      return found;
    },
    run,
  });
  // the wardrobe: the first time she is at one, the cat's word
  const spot = spotBy(spotAt, closets, 'glade_closet', () => openShop(true), () => words.say('glade_closet_hello'));
  // the dressing table: the cat's word the first time she is at one, as at the wardrobe
  const table = spotBy(new THREE.Vector3(), vanities, 'glade_vanity', () => openTable(TABLE_LINES), () => words.say('glade_vanity_hello'));
  return {
    spot, table,
    placed(kind) {
      if (kind.split('_')[0] !== 'closet' || !putCloset(g.save)) return;
      grantEarned(g.save, true);
      g.persist();
    },
    tell,
    levers: {
      closets: () => closets().map((c) => [c.x, c.y, c.z]), open: () => openShop(true),
      vanities: () => vanities().map((c) => [c.x, c.y, c.z]), openTable: () => openTable(TABLE_LINES),
    },
  };
}
