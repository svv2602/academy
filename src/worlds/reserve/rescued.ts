import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import type { Npc } from '../../game/world';
import type { Key, SpokenKey } from '../../ui/strings';
import { givePen, rescuedOf, type BabyId } from '../../game/rescued';

/**
 * The babies saved in «Заповідник» (PLAY-69; docs/worlds/world-6.md «Спасённые звери и вольер на галявине», the
 * customer's decision 2026-12-11, question 6): the last task of each resident's chain ends with a little one saved - the
 * leveret of the forest, the marmot of the steppe, the gull chick of the shore, the fennec of the desert, the seal pup
 * of the polar land - and it goes to live on «Моя галявина» (src/worlds/glade/babies.ts), the first with the pen for
 * them. Kept in the world's optional field `rescued` (src/game/rescued.ts): their ids in the order saved.
 *
 * A chain finished in a save older than the field (or with the field lost) is a baby saved as she enters, with no word;
 * one finished while she plays has the cat's word - a subtitle under a recorded line until the world's voice comes.
 */
export interface Baby { readonly id: BabyId; readonly owner: string; readonly emoji: string; readonly line: Key & SpokenKey }
export const BABIES: readonly Baby[] = [
  { id: 'leveret', owner: 'burmylo', emoji: '🐰', line: 'reserve_saved_forest' },
  { id: 'marmot', owner: 'shustriachka', emoji: '🐹', line: 'reserve_saved_steppe' },
  { id: 'gull', owner: 'leleka', emoji: '🐦', line: 'reserve_saved_shore' },
  { id: 'fennec', owner: 'povilna', emoji: '🦊', line: 'reserve_saved_desert' },
  { id: 'seal', owner: 'kovzanchyk', emoji: '🦭', line: 'reserve_saved_polar' },
];

export { rescuedOf };

export interface Rescue {
  update(): void;
  /** ?debug: the ids saved. */
  list(): string[];
}

export function createRescue(g: Game, ws: WorldState, npcs: readonly Npc[], finished: (n: Npc) => boolean): Rescue {
  const save = (b: Baby, quiet: boolean) => {
    ws.rescued = [...rescuedOf(ws), b.id];
    // the pen for them on «Моя галявина» comes with the first (src/game/build/pieces.ts PEN_SHAPES)
    givePen(g.save);
    g.persist();
    if (quiet) return;
    const n = npcs.find((x) => x.def.id === b.owner);
    if (n) g.sparks.burst(new THREE.Vector3(n.pos.x, n.pos.y + 0.8, n.pos.z), '#ffe0f0', 26, 3);
    sfx('chime');
    void g.speech.line(b.line, 'story', 5000, '🐱');   // the cat tells of it, in the world's voice
  };
  const due = () => BABIES.filter((b) => !rescuedOf(ws).includes(b.id) && npcs.some((n) => n.def.id === b.owner && finished(n)));
  // chains finished before the field: saved at once, no word
  for (const b of due()) save(b, true);
  return {
    update() { if (!g.busy) for (const b of due()) save(b, false); },
    list: () => rescuedOf(ws),
  };
}
