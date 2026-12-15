import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { folkDone } from './artifacts';

// The book's crystals of a world are the counter of the world on the screen (its residents with a finished chain), read from the save alone.
describe('folkDone: the counter of a world from the save', () => {
  const world = { id: 'forest', folk: { borovik: 1, mudrena: 3, shustrik: 2 } } as const;
  it('counts a resident once his quest reaches the steps of his chain', () => {
    const save = defaultSave();
    expect(folkDone(save, world)).toEqual({ got: 0, of: 3 });
    (save.worlds as Record<string, unknown>).forest = { quests: { borovik: 1, mudrena: 2, shustrik: 5 } };
    expect(folkDone(save, world)).toEqual({ got: 2, of: 3 });
  });
  it('knows nothing of a world without folk', () => {
    expect(folkDone(defaultSave(), { id: 'glade' })).toBeNull();
  });
});
