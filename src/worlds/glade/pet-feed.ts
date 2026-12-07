import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { cropsOf, take } from './harvest';
import type { GladePets } from './pets-here';
import { plantOfPet } from './pet-food';

export { plantOfPet } from './pet-food';

/**
 * The pets of the worlds fed on «Моя галявина» (the customer's «а - кормим питомцев миров», 2026-12-07): each world's own
 * plant (src/game/build/plants.ts WORLD_PLANT) feeds that world's pet living here (./pets-here.ts). With a crop of its
 * world's plant in the store (`worlds.glade.crops`, ./harvest.ts), «Нагодувати» at the pet: a bowl at its feet, a crop
 * taken, it eats and hops for joy. Nothing else is written. The guests (./visitors.ts) eat the first version's crops.
 */


/** m: «Нагодувати» shows with her this near a pet; s a pet eats before its joy. */
export const PET_FEED_REACH = 1.8, PET_EAT_S = 1.6;

export interface PetFeed {
  readonly spot: Spot;
  update(dt: number): void;
  /** The walkthrough's lever (`__game.petFeed`, ?debug only): feed a pet living here, as the button does. */
  readonly levers: { feed(id: string): boolean; eating(): string | null };
}

export function createPetFeed(g: Game, scope: WorldScope, pets: GladePets, ground: (x: number, z: number) => number, hooks: { onFed?(id: string): void } = {}): PetFeed {
  const ws = g.ws as unknown as Record<string, unknown>;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.07, 12), new THREE.MeshStandardMaterial({ color: '#c8e6ff', roughness: 0.8 }));
  bowl.visible = false; bowl.name = 'pet-bowl';
  g.scene.add(bowl);
  scope.own(() => { bowl.removeFromParent(); bowl.geometry.dispose(); (bowl.material as THREE.Material).dispose(); });
  let eating: { id: string; t: number } | null = null;

  const feed = (id: string) => {
    const plant = plantOfPet(id), pet = pets.levers.list().find((p) => p.id === id);
    if (eating || !plant || !pet || !take(ws, plant)) return false;
    g.persist();
    // the bowl on the ground between the pet and her, a little ahead of the pet
    const h = g.hero.root.position, [x, z] = pet.at, d = Math.hypot(h.x - x, h.z - z) || 1;
    bowl.position.set(x + ((h.x - x) / d) * 0.4, ground(x, z) + 0.035, z + ((h.z - z) / d) * 0.4);
    bowl.visible = true;
    eating = { id, t: 0 };
    sfx('pop');
    return true;
  };

  const at = new THREE.Vector3();
  let near: string | null = null;
  const spot: Spot = {
    pos: at, r: PET_FEED_REACH, label: 'glade_feed',
    // the nearest pet with a crop of its world's plant in the store: the spot moves to it here (the frame weighs the
    // button before its update)
    on: () => {
      near = null;
      if (eating) return false;
      const h = g.hero.root.position, crops = cropsOf(ws);
      let best = PET_FEED_REACH;
      for (const p of pets.levers.list()) {
        const plant = plantOfPet(p.id);
        if (!plant || !(crops[plant] ?? 0)) continue;
        const d = Math.hypot(p.at[0] - h.x, p.at[1] - h.z);
        if (d < best) { best = d; near = p.id; at.set(p.at[0], 0, p.at[1]); }
      }
      return !!near;
    },
    run: () => { if (near) feed(near); },
  };

  return {
    spot,
    update(dt) {
      if (!eating) return;
      eating.t += dt;
      if (eating.t < PET_EAT_S) return;
      const id = eating.id;
      eating = null; bowl.visible = false;
      pets.levers.joy(id);
      sfx('good');
      hooks.onFed?.(id);
    },
    levers: { feed, eating: () => eating?.id ?? null },
  };
}
