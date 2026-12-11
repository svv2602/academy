import { describe, expect, it } from 'vitest';
import { WORLD_PLANT, WORLD_PLANTS } from '../../game/build/plants';
import { PETS } from '../../game/pets';
import { plantOfPet } from './pet-food';

describe('what a pet of a world eats on the glade', () => {
  it('its world\'s own plant: every pet of the five worlds, each plant one pet\'s', () => {
    expect(Object.fromEntries(PETS.map((p) => [p.id, plantOfPet(p.id)]))).toEqual(Object.fromEntries(PETS.map((p) => [p.id, WORLD_PLANT[p.world] ?? null])));
    // a world with no plant of its own yet (the reserve's Khovrashok): its pet eats the treats, not a crop
    expect(new Set(PETS.filter((p) => WORLD_PLANT[p.world]).map((p) => plantOfPet(p.id)))).toEqual(new Set(WORLD_PLANTS));
    expect(plantOfPet('khovrashok')).toBeNull();
    expect(plantOfPet('fawn')).toBe('raspberry');
    expect(plantOfPet('nobody')).toBeNull();
  });
});
