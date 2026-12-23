import type * as THREE from 'three';
import { oneSkin, rig, shared, staticGeo, type Rig } from '../core/assets';
import type { Save } from '../core/save';
import { showNotice } from '../ui/ui';
import { CAT_HEIGHT } from './companion';
import { loadGear, type GearModels } from './gear';
import { buildHero } from './hero';
import { MYSTERY_STAR } from './mystery';
import { loadPetGear, type PetGearModels } from './petgear';
import { PETS } from './pets';

/**
 * The shared load (TECH-15): what every world is played with and no world owns - the heroine's model with her items,
 * the cat's and the pets' (PLAY-09: one model of each species of src/game/pets.ts). It runs once, next to the load of the world (src/main.ts starts both under one loading bar); a world
 * loads and builds only its own (WorldDef.load) and reads the heroine's model from the game (`g.heroRig`).
 */

/** The heroine's model with her items hung, hidden, under its bones (src/game/gear.ts): the worlds make her gear of it. */
export type HeroModel = Awaited<ReturnType<typeof buildHero>> & { gear: GearModels };

/** What the shared load hands to the game (createGame, src/game/context.ts). */
export interface Shared {
  heroRig: HeroModel; catRig: Rig;
  /**
   * The pets by species id (PLAY-09). A world showing the same model file asks for it too: the loader holds one request
   * per file (src/core/assets.ts `gltf`), each `rig` is a clone of its own.
   */
  petRigs: Record<string, Rig>;
  /** The things of the cat and the fawn hung, hidden, under their bones (src/game/petgear.ts). */
  petGear: PetGearModels;
  /** The model of a mysterious star (src/game/mystery-stars.ts): of the core, every world shows it. */
  starGeo: THREE.BufferGeometry;
}

/** The model of a mysterious star - the one the first world has on its ground - of the core now. */
const MYSTERY_STAR_FILE = 'platformer_game_pack/Star';

let failed = false;

/**
 * TECH-08: a model failed even after its repeats (src/core/assets.ts) - of the shared load or of a world's, they report
 * here. The two loads run side by side and both may fail (one file both need, no network): the game says why it stopped
 * once, whichever fails first. "Try again" reloads the page rather than loading again here: a world has put part of
 * itself into the scene by then, and a second build in this page would double it. The models that did load come from
 * the cache then.
 */
export function loadFailed(e: unknown): void {
  if (failed) return;
  failed = true;
  console.error('the game could not load:', e);
  showNotice('load_failed', () => location.reload());
}

/** The heroine (dressed as the save says), the cat and the pets. Null = failed for good, the notice is already shown. */
export function loadShared(save: Save): Promise<Shared | null> {
  // The pets are of the core: never released with a world, also when a world shows the same model file.
  // A pet whose model is a file of its world (`own`) is loaded by that world and the hub instead (loadOwnPets).
  const core = PETS.filter((p) => !p.own);
  shared(...core.map((p) => p.model), MYSTERY_STAR_FILE);
  return Promise.all([
    // The heroine's items hang under her bones while she is still in her rest pose (src/game/gear.ts).
    buildHero(save).then(async (h) => Object.assign(h, { gear: await loadGear(h) })),
    rig('extra/cat', CAT_HEIGHT, false),
    Promise.all(core.map((p) => rig(p.model, p.height, true).then((r) => [p.id, oneSkin(r)] as const))),
    staticGeo(MYSTERY_STAR_FILE, MYSTERY_STAR.model),
  ]).then(async ([heroRig, catRig, pets, starGeo]): Promise<Shared> => {
    const petRigs = Object.fromEntries(pets);
    // The pets' things hang under their bones while the models are still in their rest pose (src/game/petgear.ts).
    // They are only worn: without them the game plays on, the pets bare.
    const petGear = await loadPetGear({ cat: catRig, fawn: petRigs.fawn }).catch((e: unknown) => {
      console.warn('the things of the pets did not load', e);
      return {};
    });
    return { heroRig, catRig, petRigs, petGear, starGeo };
  }).catch((e: unknown) => { loadFailed(e); return null; });
}
