import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { tellOnce } from './pip-told';

describe('a line about Pip said once in a game', () => {
  it('the first time it is said and written; never again; another line is its own', () => {
    const save = defaultSave();
    expect(save.pip.told).toBeUndefined();
    expect(tellOnce(save, 'pip_cat_star')).toBe(true);
    expect(save.pip.told).toEqual(['pip_cat_star']);
    expect(tellOnce(save, 'pip_cat_star')).toBe(false);
    expect(tellOnce(save, 'pip_cat_star')).toBe(false);
    expect(save.pip.told).toEqual(['pip_cat_star']);
    expect(tellOnce(save, 'pip_cat_en_off')).toBe(true);
    expect(save.pip.told).toEqual(['pip_cat_star', 'pip_cat_en_off']);
  });
});
