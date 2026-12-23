/**
 * The cat's word of the stones at the arches, `hub_amulet` (the audit of 2026-12-23: said in the gift's scene, by the Tree,
 * the stones it tells of were behind her and out of sight). The gift (./amulet-gift.ts) leaves it owed in the hub's flags;
 * it is said once she comes up to an arch with stones on a calm screen. She walks away before it begins, or leaves the
 * hub - it stays owed, for this visit or the next. A save given the amulet before has no flag: it heard the word then.
 */
import type { SpokenKey } from '../../ui/strings';
import { seasonsHere } from '../../game/season-pack';
import type { Game } from '../../game/context';

/** The hub's flag: the word of the stones is owed. */
export const AMULET_WORD = 'amulet_word_due';
/** m from an arch where its stones are before her eyes. */
export const STONES_NEAR = 5;

export function createAmuletWord(g: Pick<Game, 'hero' | 'persist' | 'speech'>, flags: Record<string, boolean>, arches: readonly { x: number; z: number }[]) {
  let asked = false;
  const near = () => { const p = g.hero.root.position; return arches.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < STONES_NEAR); };
  return {
    /** The amulet is hers: the word is owed (saved by the gift). */
    owe: () => { flags[AMULET_WORD] = true; },
    /** `calm` - the screen is hers and nothing of the hub's own is going on. */
    update(calm: boolean) {
      if (asked || !calm || flags[AMULET_WORD] !== true || !near() || !seasonsHere()) return;
      asked = true;
      g.speech.later('hub_amulet' as SpokenKey, 6000, {
        life: Infinity, still: near, offer: 'world',
        then: (said) => { asked = false; if (!said) return; delete flags[AMULET_WORD]; g.persist(); },
      });
    },
  };
}
