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

/**
 * The audit of 2026-12-22: six words in twenty seconds of a morning, one against another. In the first seconds of an entry
 * the cat says at most MORNING_WORDS of its own accord; the rest wait for her next visit. What answers something she has
 * just done (ANSWERS) is said as ever. Vushko's story (`glade_vushko_*`, ./vushko.ts) is said as ever too, and takes one of
 * the places: its steps go by the days, so a word put off would never be heard at its own place.
 *
 * `first` of `gladeWords`: the words of this entry that take their places before those held over from the last one. The
 * audit of 2026-12-23: the wicket of a whole new world stood open, and its word gave way to the building's and the
 * dominoes' - at the first entry after the last final she was not told of it at all.
 */
export const MORNING_WORDS = 2, MORNING_S = 30;
const ANSWERS: readonly GladeWord[] = ['glade_first_piece', 'glade_world_piece', 'glade_door', 'glade_roof', 'glade_first_bed', 'glade_tomorrow', 'glade_first_crop', 'glade_fed', 'glade_pet_fed', 'glade_closet_hello'];
/** The words nothing asks for again by itself (a guest comes once, the bed moves once): held over to the next visit in the flags. */
const ASKED_ONCE = (key: GladeWord) => key.startsWith('glade_guest_') || key === 'glade_bed_moved';

export interface GladeWords {
  /** Asks for `key` once in the game: nothing if said before or waiting now. `still`: the word is dropped once this says no. */
  say(key: GladeWord, hold?: number, still?: () => boolean): void;
  /** Said already (or waiting now)? */
  said(key: GladeWord): boolean;
  /** Asks again, once she is out, for the words held back indoors; `dt` counts the morning of the entry. */
  update(dt?: number): void;
}

/** The first morning of the game: it begins at home, and the road from there goes on to the Tree (src/game/home-day.ts). */
export const firstMorning = (save: Game['save']): boolean => !!save?.home?.first && save.home.day === dayKey(new Date());

export function gladeWords(g: Game, indoors: () => boolean = () => false, first: readonly GladeWord[] = []): GladeWords {
  const flags = g.ws.flags, waiting = new Set<string>(), held = new Map<GladeWord, number>(), nextVisit = new Set<GladeWord>();
  const said = (key: GladeWord) => !!flags[`said_${key}`] || waiting.has(key) || nextVisit.has(key);
  let age = 0, own = 0;
  function say(key: GladeWord, hold = 1500, still?: () => boolean) {
    // the first morning of the game begins at home and goes on to the Tree (src/game/home-day.ts): the cat does not
    // tell of the building there; another day asks again
    // (the second hello, «press Build», is about the same building: also not then - the road goes to the Tree)
    if ((key === 'glade_hello_1' || key === 'glade_hello_2') && firstMorning(g.save)) return;
    if (said(key)) return;
    if (indoors()) { held.set(key, hold); return; }
    if (age < MORNING_S && !ANSWERS.includes(key)) {
      if (own >= MORNING_WORDS && !key.startsWith('glade_vushko_')) {
        nextVisit.add(key);
        if (ASKED_ONCE(key)) { flags[`held_${key}`] = true; g.persist(); }
        return;
      }
      own++;
    }
    waiting.add(key);
    g.speech.later(key as SpokenKey, hold, {
      // the hellos of the place are the cat's own call: they wait for the finale of the first world (./offers.ts); what answers
      // something she did (a guest came, a gift) is no offer
      offer: key === 'glade_hello_1' || key === 'glade_hello_2' ? 'world' : undefined,
      // `still` only where the thing may be gone by the time of the word (ripe beds gathered): a word with it is not one
      // of the few that may wait, and with it on all the cat would say every one in a row
      life: Infinity, still,
      then: (done) => {
        waiting.delete(key);
        if (done) { flags[`said_${key}`] = true; delete flags[`held_${key}`]; g.persist(); } else if (indoors()) held.set(key, hold);
      },
    });
  }
  // (the wicket stays open: a word of something that lasts, it is not crowded out of the queue by words of moments)
  for (const key of first) say(key, key === 'glade_hello_1' ? 2500 : undefined, key === 'glade_reserve_open' ? () => true : undefined);
  for (const flag of Object.keys(flags)) if (flag.startsWith('held_')) say(flag.slice('held_'.length) as GladeWord);
  return {
    said: (key) => said(key) || held.has(key),
    say,
    update(dt = 0) {
      age += dt;
      if (!held.size || indoors()) return;
      const all = [...held];
      held.clear();
      for (const [key, hold] of all) say(key, hold);
    },
  };
}
