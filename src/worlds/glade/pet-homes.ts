/**
 * Where the pets of the worlds live on «Моя галявина» and which of them are there (PLAY-66), with nothing of three.js or
 * the game: tested alone (./pet-homes.test.ts). Each pet found in its world (src/game/pets.ts `foundPets`) has its place
 * on the meadow, by the sides of where she arrives: off the plot, the wicket and the way between them (./layout.ts
 * `kept`), clear of the guests' places (./visitor-rules.ts HOMES) and of each other, inside the meadow.
 */
import { PETS } from '../../game/pets';
import { RADIUS, kept } from './layout';
import { HOMES } from './visitor-rules';

/** A pet's place: where it stands and which way it looks (towards the way from the wicket to the plot). */
export interface PetHome { x: number; z: number; facing: number }
const home = (x: number, z: number): PetHome => ({ x, z, facing: Math.atan2(-x, 0) });
/** The places by species (every species of PETS has one): two on each side of the arrival, the fifth further out. */
export const PET_HOMES: Readonly<Record<string, PetHome>> = {
  fawn: home(-10, 2.5),
  owlet: home(10, 2.5),
  bulchik: home(-12, 10.5),
  zheleyka: home(12.5, 7),
  pushok: home(-8.5, 9.5),
  khovrashok: home(9, 10.5),
};
/** m: a pet potters this far from its place; its place keeps this clear of the guests', the others' and of what is kept. */
export const PET_ROAM = 0.8, PET_CLEAR = 3;
/** m inside the meadow's edge a place keeps. */
export const PET_EDGE = 3;

/** A place of a species not in PET_HOMES (one added later): further round the meadow, on its left side. */
export const homeOf = (id: string): PetHome => PET_HOMES[id] ?? home(-14, 4 + 3 * (PETS.findIndex((p) => p.id === id) % 3));

/**
 * The pets that live on the meadow now: those found, but not the one that walks after her (`follows`: the species of
 * the follower in the place, null - none walks after her); in the order of PETS.
 */
export function residents(found: readonly string[], follows: string | null): string[] {
  return PETS.map((p) => p.id).filter((id) => found.includes(id) && id !== follows);
}

/** What is wrong with the places (empty: nothing) - for the test. */
export function homeProblems(): string[] {
  const out: string[] = [];
  const list = PETS.map((p) => [p.id, homeOf(p.id)] as const);
  for (const [id, h] of list) {
    if (!PET_HOMES[id]) out.push(`${id}: no place of its own`);
    if (Math.hypot(h.x, h.z) > RADIUS - PET_EDGE) out.push(`${id}: too near the meadow's edge`);
    if (kept(h.x, h.z, PET_CLEAR)) out.push(`${id}: on the plot, at the wicket or on the way between them`);
    for (const [g, at] of Object.entries(HOMES)) if (Math.hypot(at.x - h.x, at.z - h.z) < PET_CLEAR + PET_ROAM) out.push(`${id}: by the ${g}'s place`);
    for (const [o, at] of list) if (o < id && Math.hypot(at.x - h.x, at.z - h.z) < PET_CLEAR) out.push(`${id}: by the ${o}'s place`);
  }
  return out;
}
