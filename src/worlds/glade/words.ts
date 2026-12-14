import type { Game } from '../../game/context';
import type { SpokenKey } from '../../ui/strings';
import type { GuestId } from '../../game/build/guests';

/**
 * The cat's words of «Моя галявина» (VOICE-19): each once in the whole game, a word of an event said at the next quiet
 * moment (`speech.later`, VOICE-17) while she is in the place - leaving it clears the queue, and a word not said yet is
 * asked for again next time. Said is marked in the place's flags (`said_<key>`) when it starts.
 */
export type GladeWord =
  | 'glade_hello_1' | 'glade_hello_2' | 'glade_first_piece' | 'glade_door' | 'glade_roof' | 'glade_first_bed' | 'glade_sprout'
  | 'glade_ripe' | 'glade_first_crop' | 'glade_fed' | 'glade_tomorrow' | 'glade_pet' | 'glade_world_piece' | 'glade_pet_fed' | 'glade_bed_moved' | 'glade_house_found' | 'glade_closet_hello' | 'glade_vanity_hello' | 'glade_reserve_open' | 'glade_domino_intro' | `glade_guest_${GuestId}`;

export interface GladeWords {
  /** Asks for `key` once in the game: nothing if said before or waiting now. */
  say(key: GladeWord, hold?: number): void;
  /** Said already (or waiting now)? */
  said(key: GladeWord): boolean;
}

export function gladeWords(g: Game): GladeWords {
  const flags = g.ws.flags, waiting = new Set<string>();
  const said = (key: GladeWord) => !!flags[`said_${key}`] || waiting.has(key);
  return {
    said,
    say(key, hold = 1500) {
      if (said(key)) return;
      waiting.add(key);
      g.speech.later(key as SpokenKey, hold, {
        life: Infinity,
        then: (done) => { waiting.delete(key); if (done) { flags[`said_${key}`] = true; g.persist(); } },
      });
    },
  };
}
