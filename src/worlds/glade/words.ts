import type { Game } from '../../game/context';
import { dayKey } from '../../game/playtime';
import type { SpokenKey } from '../../ui/strings';
import type { GuestId } from '../../game/build/guests';

/**
 * The cat's words of «Моя галявина» (VOICE-19): each once in the whole game, a word of an event said at the next quiet
 * moment (`speech.later`, VOICE-17) while she is in the place - leaving it clears the queue, and a word not said yet is
 * asked for again next time. Said is marked in the place's flags (`said_<key>`) when it starts. While she is indoors (the
 * room of the family's house) nothing of the place is said: the words wait for her to come out (./family-room.ts empties
 * the queue as she comes in, and a word dropped there is held here).
 */
export type GladeWord =
  | 'glade_hello_1' | 'glade_hello_2' | 'glade_first_piece' | 'glade_door' | 'glade_roof' | 'glade_first_bed' | 'glade_sprout'
  | 'glade_ripe' | 'glade_first_crop' | 'glade_fed' | 'glade_tomorrow' | 'glade_pet' | 'glade_world_piece' | 'glade_pet_fed' | 'glade_bed_moved' | 'glade_house_found' | 'glade_closet_hello' | 'glade_reserve_open' | 'glade_domino_intro' | `glade_guest_${GuestId}` | `glade_vushko_${1 | 2 | 3 | 4}`;

export interface GladeWords {
  /** Asks for `key` once in the game: nothing if said before or waiting now. */
  say(key: GladeWord, hold?: number): void;
  /** Said already (or waiting now)? */
  said(key: GladeWord): boolean;
  /** Asks again, once she is out, for the words held back indoors. */
  update(): void;
}

/** The first morning of the game: it begins at home, and the road from there goes on to the Tree (src/game/home-day.ts). */
export const firstMorning = (save: Game['save']): boolean => !!save?.home?.first && save.home.day === dayKey(new Date());

export function gladeWords(g: Game, indoors: () => boolean = () => false): GladeWords {
  const flags = g.ws.flags, waiting = new Set<string>(), held = new Map<GladeWord, number>();
  const said = (key: GladeWord) => !!flags[`said_${key}`] || waiting.has(key);
  function say(key: GladeWord, hold = 1500) {
    // the first morning of the game begins at home and goes on to the Tree (src/game/home-day.ts): the cat does not
    // tell of the building there; another day asks again
    // (the second hello, «press Build», is about the same building: also not then - the road goes to the Tree)
    if ((key === 'glade_hello_1' || key === 'glade_hello_2') && firstMorning(g.save)) return;
    if (said(key)) return;
    if (indoors()) { held.set(key, hold); return; }
    waiting.add(key);
    g.speech.later(key as SpokenKey, hold, {
      // the hellos of the place are the cat's own call: they wait for the finale of the first world (./offers.ts); what answers
      // something she did (a guest came, a gift) is no offer
      offer: key === 'glade_hello_1' || key === 'glade_hello_2' ? 'world' : undefined,
      // no `still`: a word with it is not one of the few that may wait, and the cat would say every one in a row
      life: Infinity,
      then: (done) => {
        waiting.delete(key);
        if (done) { flags[`said_${key}`] = true; g.persist(); } else if (indoors()) held.set(key, hold);
      },
    });
  }
  return {
    said: (key) => said(key) || held.has(key),
    say,
    update() {
      if (!held.size || indoors()) return;
      const all = [...held];
      held.clear();
      for (const [key, hold] of all) say(key, hold);
    },
  };
}
