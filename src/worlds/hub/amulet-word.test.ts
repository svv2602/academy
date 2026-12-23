// The word of the amulet's stones (./amulet-word.ts): said once she is by an arch of them, never lost if she walks away.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

const pack = { here: true };
vi.mock('../../game/season-pack', () => ({ seasonsHere: () => pack.here }));
const { AMULET_WORD, STONES_NEAR, createAmuletWord } = await import('./amulet-word');

interface Asked { key: string; still: () => boolean; then: (said: boolean) => void }
function hub(flags: Record<string, boolean> = {}) {
  const asked: Asked[] = [], persist = vi.fn(), hero = { root: new THREE.Object3D() };
  const speech = { later: (key: string, _hold: number, o: Omit<Asked, 'key'>) => { asked.push({ key, ...o }); } };
  const word = createAmuletWord({ hero, persist, speech } as never, flags, [{ x: 0, z: 12 }, { x: 12, z: 0 }]);
  const at = (x: number, z: number) => hero.root.position.set(x, 0, z);
  return { asked, persist, word, at, flags };
}

describe('the word of the stones at the arches', () => {
  it('owed by the gift: not by the Tree, but at an arch, once; the flag goes as the word begins', () => {
    const h = hub();
    h.word.owe(); h.at(0, 0);
    h.word.update(true);
    expect(h.asked).toEqual([]);
    h.at(0, 12 - STONES_NEAR + 1);
    h.word.update(false);                       // a scene, a card: not now
    expect(h.asked).toEqual([]);
    h.word.update(true); h.word.update(true);
    expect(h.asked.map((a) => a.key)).toEqual(['hub_amulet']);
    expect(h.flags[AMULET_WORD]).toBe(true);
    h.asked[0].then(true);
    expect(h.flags).not.toHaveProperty(AMULET_WORD);
    expect(h.persist).toHaveBeenCalledTimes(1);
    h.word.update(true);
    expect(h.asked).toHaveLength(1);
  });
  it('she walks away before it begins, or leaves the hub: still owed, asked again at the next arch and the next visit', () => {
    const h = hub();
    h.word.owe(); h.at(0, 10); h.word.update(true);
    h.at(0, 0);
    expect(h.asked[0].still()).toBe(false);
    h.asked[0].then(false);
    h.at(10, 0); h.word.update(true);
    expect(h.asked).toHaveLength(2);
    h.asked[1].then(false);
    const next = hub(h.flags);
    next.at(0, 10); next.word.update(true);
    expect(next.asked).toHaveLength(1);
  });
  it('an amulet given before this rule: no flag, no word again; the pack of the seasons not here - it waits', () => {
    const old = hub(); old.at(0, 10); old.word.update(true);
    expect(old.asked).toEqual([]);
    const h = hub({ [AMULET_WORD]: true }); h.at(0, 10);
    pack.here = false; h.word.update(true); expect(h.asked).toEqual([]);
    pack.here = true; h.word.update(true); expect(h.asked).toHaveLength(1);
  });
});
