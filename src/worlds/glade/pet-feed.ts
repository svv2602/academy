import * as THREE from 'three';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { cropsOf, take } from './harvest';
import { eatTreat, treatsOf } from './kitchen-rules';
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
  /** «Пригостити»: one of her treats (./kitchen.ts) to the nearest pet with no crop of its world's plant in the store. */
  readonly treatSpot: Spot;
  update(dt: number): void;
  /** The walkthrough's lever (`__game.petFeed`, ?debug only): feed a pet living here, as the button does. */
  /** The cat's treat for the pets named (or all living here): each not eating eats from its bowl and hops; nothing written. How many. */
  treat(who: readonly string[] | 'all'): number;
  readonly levers: { feed(id: string): boolean; eating(): string | null };
}

export function createPetFeed(g: Game, scope: WorldScope, pets: GladePets, ground: (x: number, z: number) => number, hooks: { onFed?(id: string): void; onTreated?(id: string): void } = {}): PetFeed {
  const ws = g.ws as unknown as Record<string, unknown>;
  // a bowl a pet eating (the cat's treat feeds them all at once), one geometry and material for all
  const bowlGeo = new THREE.CylinderGeometry(0.14, 0.1, 0.07, 12), bowlMat = new THREE.MeshStandardMaterial({ color: '#c8e6ff', roughness: 0.8 });
  const eating = new Map<string, { t: number; bowl: THREE.Mesh; treat: boolean }>();
  scope.own(() => { for (const e of eating.values()) e.bowl.removeFromParent(); eating.clear(); bowlGeo.dispose(); bowlMat.dispose(); });

  /** Feeds a pet: with a crop of its world's plant taken from the store, or (`treat`) the cat's treat - nothing taken. */
  const feed = (id: string, treat = false) => {
    const plant = plantOfPet(id), pet = pets.levers.list().find((p) => p.id === id);
    if (eating.has(id) || !pet || (!treat && (!plant || !take(ws, plant)))) return false;
    if (!treat) g.persist();
    // the bowl on the ground between the pet and her, a little ahead of the pet
    const h = g.hero.root.position, [x, z] = pet.at, d = Math.hypot(h.x - x, h.z - z) || 1;
    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    bowl.name = 'pet-bowl';
    bowl.position.set(x + ((h.x - x) / d) * 0.4, ground(x, z) + 0.035, z + ((h.z - z) / d) * 0.4);
    g.scene.add(bowl);
    eating.set(id, { t: 0, bowl, treat });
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
      if (eating.size) return false;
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
  const treatAt = new THREE.Vector3();
  let treated: string | null = null;
  const treatSpot: Spot = {
    pos: treatAt, r: PET_FEED_REACH, label: 'glade_treat',
    on: () => {
      treated = null;
      if (eating.size || treatsOf(ws) < 1) return false;
      const h = g.hero.root.position, crops = cropsOf(ws);
      let best = PET_FEED_REACH;
      for (const p of pets.levers.list()) {
        const plant = plantOfPet(p.id);
        if (plant && (crops[plant] ?? 0) > 0) continue;
        const d = Math.hypot(p.at[0] - h.x, p.at[1] - h.z);
        if (d < best) { best = d; treated = p.id; treatAt.set(p.at[0], 0, p.at[1]); }
      }
      return !!treated;
    },
    run: () => { if (treated && feed(treated, true)) { eatTreat(ws); g.persist(); hooks.onTreated?.(treated); } },
  };

  return {
    spot,
    treatSpot,
    update(dt) {
      for (const [id, e] of eating) {
        e.t += dt;
        if (e.t < PET_EAT_S) continue;
        eating.delete(id); e.bowl.removeFromParent();
        pets.levers.joy(id);
        sfx('good');
        if (!e.treat) hooks.onFed?.(id);
      }
    },
    treat: (who) => pets.levers.list().filter((p) => who === 'all' || who.includes(p.id)).reduce((n, p) => n + (feed(p.id, true) ? 1 : 0), 0),
    levers: { feed: (id) => feed(id), eating: () => eating.keys().next().value ?? null },
  };
}
